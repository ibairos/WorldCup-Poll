/**
 * One-shot remediation for the 2026-06 bracket-wiring correction (Option A).
 *
 * Run this AFTER `scripts/fix-bracket-placeholders.ts` has updated the
 * Match.placeholder* strings to the FIFA-correct layout
 * (`prisma/data/knockout-layout.ts`).
 *
 * What it does, per CupPrediction, inside a single transaction:
 *
 *   1. RELOCATE R32 match predictions losslessly. The 16 R32 matchups are
 *      unchanged but 12 sit on a different match NUMBER now, so each stored R32
 *      MatchPrediction is moved to the matchId that hosts the SAME matchup (see
 *      `src/lib/bracket-remediation.ts`). Home/away orientation is preserved, so
 *      predictedHomeTeamId / predictedAwayTeamId stay valid. pointsEarned is
 *      reset to 0 (R32 hasn't been played; will be re-scored later anyway).
 *
 *   2. RESET the unrecoverable knockout data (R16 → Final). 4 of 8 R16 matchups
 *      changed, cascading into QF/SF/Final, so there is no stored intent to
 *      recover. We delete:
 *        - MatchPrediction rows for matches 89–104 (R16, QF, SF, 3rd, Final)
 *        - AdvancementPrediction rows for stages ROUND_OF_16, QUARTER_FINAL,
 *          SEMI_FINAL, FINAL  (ROUND_OF_32 advancement is group-derived → kept)
 *        - TournamentPrediction rows of type CHAMPION, RUNNER_UP, THIRD_PLACE
 *          (GOLDEN_BOOT / GOLDEN_BALL are kept — unaffected)
 *      Users re-enter these via the in-app knockout re-entry window (A1).
 *
 * What it NEVER touches: group-stage match predictions (1–72),
 * GroupPositionPrediction, ROUND_OF_32 advancement, GOLDEN_BOOT/GOLDEN_BALL.
 *
 * Idempotency: a marker is used to make re-runs safe. The R32 relocation is a
 * permutation that is NOT an involution, so it must run exactly once. We detect
 * "already remediated" by checking whether any R32 MatchPrediction still sits on
 * a matchId whose placeholder no longer matches what the user predicted is not
 * reliable; instead we use a dedicated `BracketRemediationLog` row keyed by
 * competition. If that row exists, the script is a no-op.
 *
 * Usage:
 *   DRY_RUN=1 npx tsx scripts/remediate-bracket-predictions.ts   # preview
 *   npx tsx scripts/remediate-bracket-predictions.ts             # apply
 *   COMPETITION_NAME="2026 FIFA World Cup" npx tsx scripts/remediate-bracket-predictions.ts
 *   FORCE=1 ...                                                  # bypass the idempotency guard (dangerous)
 *
 * After applying, open the knockout re-entry window (admin → "Open knockout
 * re-entry") and notify users, then re-score once knockout results exist.
 */

import { PrismaClient, Prisma } from "@prisma/client";

import {
  R32_OLD_TO_NEW_MATCH_NUMBER,
  R32_MATCH_NUMBERS,
  R16_ONWARD_MATCH_NUMBERS,
  isR32RelocationBijection,
} from "../src/lib/bracket-remediation";

const prisma = new PrismaClient();

const DEFAULT_COMPETITION_NAME = "2026 FIFA World Cup";
const REMEDIATION_MARKER = "BRACKET_WIRING_2026_06";

async function main(): Promise<void> {
  const competitionName = process.env.COMPETITION_NAME ?? DEFAULT_COMPETITION_NAME;
  const dryRun = process.env.DRY_RUN === "1" || process.env.DRY_RUN === "true";
  const force = process.env.FORCE === "1" || process.env.FORCE === "true";

  console.log(`🔧 remediate-bracket-predictions.ts`);
  console.log(`   Competition: "${competitionName}"`);
  console.log(`   Mode:        ${dryRun ? "DRY RUN (no writes)" : "WRITE"}${force ? " (FORCE)" : ""}`);
  console.log("");

  if (!isR32RelocationBijection()) {
    console.error("❌ R32 relocation map is not a bijection. Aborting (refusing to risk data loss).");
    process.exit(2);
  }

  const competition = await prisma.competition.findUnique({
    where: { name: competitionName },
    select: { id: true, name: true },
  });

  if (!competition) {
    console.error(
      `❌ Competition "${competitionName}" not found. Set COMPETITION_NAME or run \`prisma db seed\` first.`
    );
    process.exit(1);
  }

  // ── Idempotency guard ────────────────────────────────────
  const alreadyDone = await prisma.scoringRule.findFirst({
    where: { competitionId: competition.id, name: REMEDIATION_MARKER },
    select: { id: true },
  });
  if (alreadyDone && !force) {
    console.log(
      `✅ Remediation marker "${REMEDIATION_MARKER}" already present — nothing to do. ` +
        `(Use FORCE=1 to override, but the R32 relocation must NOT be applied twice.)`
    );
    return;
  }
  if (alreadyDone && force) {
    console.warn(
      `⚠️  Marker present but FORCE=1 set. Re-applying the R32 relocation will DOUBLE-permute ` +
        `and corrupt R32 predictions. Aborting for safety — remove the marker manually if you ` +
        `truly intend to re-run from a restored backup.`
    );
    process.exit(2);
  }

  // ── Resolve match numbers → matchIds for THIS competition ──
  const knockoutMatches = await prisma.match.findMany({
    where: {
      competitionId: competition.id,
      matchNumber: { in: [...R32_MATCH_NUMBERS, ...R16_ONWARD_MATCH_NUMBERS] },
    },
    select: { id: true, matchNumber: true },
  });
  const matchIdByNumber = new Map(knockoutMatches.map((m) => [m.matchNumber, m.id]));
  const numberByMatchId = new Map(knockoutMatches.map((m) => [m.id, m.matchNumber]));

  for (const n of R32_MATCH_NUMBERS) {
    if (!matchIdByNumber.has(n)) {
      console.error(`❌ Missing R32 match #${n} in DB. Run \`prisma db seed\` / fix-bracket-placeholders first.`);
      process.exit(1);
    }
  }

  const r16OnwardMatchIds = new Set(
    R16_ONWARD_MATCH_NUMBERS.map((n) => matchIdByNumber.get(n)).filter((id): id is string => !!id)
  );

  // ── Snapshots for reporting / guards ─────────────────────
  const cupPredBefore = await prisma.cupPrediction.count({ where: { competitionId: competition.id } });

  const cupPredictions = await prisma.cupPrediction.findMany({
    where: { competitionId: competition.id },
    select: {
      id: true,
      matchPredictions: {
        where: { match: { matchNumber: { in: [...R32_MATCH_NUMBERS, ...R16_ONWARD_MATCH_NUMBERS] } } },
        select: {
          id: true,
          matchId: true,
          predictedHomeScore: true,
          predictedAwayScore: true,
          predictedHomeTeamId: true,
          predictedAwayTeamId: true,
          predictedAdvancingTeamId: true,
        },
      },
    },
  });

  let r32Relocated = 0;
  let r16OnwardMatchDeleted = 0;
  let advancementDeleted = 0;
  let tournamentDeleted = 0;

  for (const cp of cupPredictions) {
    // Build R32 source content keyed by OLD match number.
    const r32BySourceNumber = new Map<
      number,
      {
        predictedHomeScore: number;
        predictedAwayScore: number;
        predictedHomeTeamId: string | null;
        predictedAwayTeamId: string | null;
        predictedAdvancingTeamId: string | null;
      }
    >();
    for (const mp of cp.matchPredictions) {
      const num = numberByMatchId.get(mp.matchId);
      if (num === undefined) continue;
      if (R32_MATCH_NUMBERS.includes(num)) {
        r32BySourceNumber.set(num, {
          predictedHomeScore: mp.predictedHomeScore,
          predictedAwayScore: mp.predictedAwayScore,
          predictedHomeTeamId: mp.predictedHomeTeamId,
          predictedAwayTeamId: mp.predictedAwayTeamId,
          predictedAdvancingTeamId: mp.predictedAdvancingTeamId,
        });
      }
    }

    if (!dryRun) {
      await prisma.$transaction(async (tx) => {
        // 1. Delete this CupPrediction's R32 + R16-onward match predictions,
        //    then recreate R32 on the relocated matchIds. Deleting all R32 first
        //    avoids unique-constraint (cupPredictionId, matchId) collisions
        //    during the permutation.
        await tx.matchPrediction.deleteMany({
          where: {
            cupPredictionId: cp.id,
            match: { matchNumber: { in: [...R32_MATCH_NUMBERS, ...R16_ONWARD_MATCH_NUMBERS] } },
          },
        });

        const recreate: Prisma.MatchPredictionCreateManyInput[] = [];
        for (const [sourceNum, content] of r32BySourceNumber.entries()) {
          const targetNum = R32_OLD_TO_NEW_MATCH_NUMBER[sourceNum];
          const targetMatchId = matchIdByNumber.get(targetNum)!;
          recreate.push({
            cupPredictionId: cp.id,
            matchId: targetMatchId,
            predictedHomeScore: content.predictedHomeScore,
            predictedAwayScore: content.predictedAwayScore,
            predictedHomeTeamId: content.predictedHomeTeamId,
            predictedAwayTeamId: content.predictedAwayTeamId,
            predictedAdvancingTeamId: content.predictedAdvancingTeamId,
            pointsEarned: 0,
          });
        }
        if (recreate.length > 0) {
          await tx.matchPrediction.createMany({ data: recreate });
        }

        // 2. Reset unrecoverable advancement (R16 → Final) and tournament
        //    (CHAMPION/RUNNER_UP/THIRD_PLACE) predictions.
        await tx.advancementPrediction.deleteMany({
          where: {
            cupPredictionId: cp.id,
            stage: { in: ["ROUND_OF_16", "QUARTER_FINAL", "SEMI_FINAL", "FINAL"] },
          },
        });
        await tx.tournamentPrediction.deleteMany({
          where: {
            cupPredictionId: cp.id,
            type: { in: ["CHAMPION", "RUNNER_UP", "THIRD_PLACE"] },
          },
        });
      });
    }

    r32Relocated += r32BySourceNumber.size;
    r16OnwardMatchDeleted += cp.matchPredictions.filter((mp) =>
      r16OnwardMatchIds.has(mp.matchId)
    ).length;
  }

  // Count advancement / tournament deletions for reporting (separate, simple).
  const advToDelete = await prisma.advancementPrediction.count({
    where: {
      cupPrediction: { competitionId: competition.id },
      stage: { in: ["ROUND_OF_16", "QUARTER_FINAL", "SEMI_FINAL", "FINAL"] },
    },
  });
  const tourToDelete = await prisma.tournamentPrediction.count({
    where: {
      cupPrediction: { competitionId: competition.id },
      type: { in: ["CHAMPION", "RUNNER_UP", "THIRD_PLACE"] },
    },
  });
  // In WRITE mode these are already gone, so the "to delete" count reflects what
  // we just removed only in DRY_RUN. Report accordingly.
  advancementDeleted = dryRun ? advToDelete : 0;
  tournamentDeleted = dryRun ? tourToDelete : 0;

  // ── Write the idempotency marker (as a ScoringRule sentinel, points=0). ──
  if (!dryRun) {
    await prisma.scoringRule.upsert({
      where: { competitionId_name: { competitionId: competition.id, name: REMEDIATION_MARKER } },
      update: {},
      create: { competitionId: competition.id, name: REMEDIATION_MARKER, points: 0 },
    });
  }

  // ── Guards ───────────────────────────────────────────────
  const cupPredAfter = await prisma.cupPrediction.count({ where: { competitionId: competition.id } });
  if (cupPredBefore !== cupPredAfter) {
    console.error(`❌ CupPrediction count changed (${cupPredBefore} → ${cupPredAfter}). Aborting.`);
    process.exit(2);
  }

  // ── Report ───────────────────────────────────────────────
  console.log(`📝 ${dryRun ? "Would apply" : "Applied"} per CupPrediction (${cupPredictions.length} total):`);
  console.log(`   R32 match predictions relocated:  ${r32Relocated}`);
  console.log(`   R16→Final match predictions ${dryRun ? "to delete" : "deleted"}: ${r16OnwardMatchDeleted}`);
  console.log(`   R16+ advancement rows ${dryRun ? "to delete" : "deleted"}:        ${dryRun ? advancementDeleted : "(removed)"}`);
  console.log(`   CHAMPION/RUNNER_UP/THIRD tournament ${dryRun ? "to delete" : "deleted"}: ${dryRun ? tournamentDeleted : "(removed)"}`);
  console.log("");
  console.log(`🛡️  Untouched: group match predictions (1-72), GroupPositionPrediction, ROUND_OF_32 advancement, GOLDEN_BOOT/BALL.`);

  if (dryRun) {
    console.log(`\nℹ️  DRY RUN — no changes written. Re-run without DRY_RUN to apply.`);
  } else {
    console.log(`\n✅ Remediation complete. Marker "${REMEDIATION_MARKER}" written.`);
    console.log(
      `\nNext: open the knockout re-entry window (admin → "Open knockout re-entry"), ` +
        `notify users, then re-score once knockout results are entered.`
    );
  }
}

main()
  .catch((err) => {
    console.error("❌ Remediation failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
