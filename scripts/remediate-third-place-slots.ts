/**
 * Corrective remediation for the FIFA Annex C third-place slot fix.
 *
 * Run this AFTER `src/lib/data/fifa-third-place-slots-2026.ts` has been
 * populated with the 495-row Annex C table (commit "populate FIFA Annex C
 * third-place slot lookup").
 *
 * Background: while the lookup was empty, the wizard resolved best-third-placed
 * teams into Round-of-32 host slots with a valid-but-not-FIFA backtracking
 * order, and froze those participants into each MatchPrediction
 * (predictedHomeTeamId / predictedAwayTeamId) at submit time. This affects the
 * away ("third place") side of the 8 third-place R32 matches and any
 * downstream R16→Final participants derived from them.
 *
 * What it does, per CupPrediction:
 *   - Rebuilds that user's group standings from their OWN stored group-stage
 *     match predictions (via `computeKnockoutTeamCorrections`).
 *   - Recomputes the correct knockout participants for the whole chain
 *     (R32 → Final) using the now-populated FIFA lookup.
 *   - Updates ONLY the changed predicted team-id fields
 *     (predictedHomeTeamId / predictedAwayTeamId) and remaps
 *     predictedAdvancingTeamId to follow its side.
 *
 * What it NEVER touches: any predicted score, group-stage predictions,
 * GroupPositionPrediction, AdvancementPrediction, TournamentPrediction
 * (Golden Boot / Ball), or any row deletion. Nothing is deleted; scores are
 * preserved verbatim so users don't have to re-enter anything.
 *
 * Idempotency: the transform recomputes to the FIFA-correct value, so running
 * it twice is a no-op on the second run (the diff is empty). It is therefore
 * safe to re-run; no stamp/guard is required.
 *
 * Usage:
 *   DRY_RUN=1 npx tsx scripts/remediate-third-place-slots.ts   # preview
 *   npx tsx scripts/remediate-third-place-slots.ts             # apply
 *   COMPETITION_NAME="2026 FIFA World Cup" npx tsx scripts/remediate-third-place-slots.ts
 */

import { PrismaClient } from "@prisma/client";


import {
  computeKnockoutTeamCorrections,
  diffCorrections,
  type StoredMatchPrediction,
} from "../src/lib/third-place-remediation";
import type { BracketMatchInput } from "../src/lib/bracket-resolution";

const prisma = new PrismaClient();

const DEFAULT_COMPETITION_NAME = "2026 FIFA World Cup";

async function main(): Promise<void> {
  const competitionName = process.env.COMPETITION_NAME ?? DEFAULT_COMPETITION_NAME;
  const dryRun = process.env.DRY_RUN === "1" || process.env.DRY_RUN === "true";

  console.log(`🔧 remediate-third-place-slots.ts`);
  console.log(`   Competition: "${competitionName}"`);
  console.log(`   Mode:        ${dryRun ? "DRY RUN (no writes)" : "WRITE"}`);
  console.log("");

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

  // Load the full match catalog (group + knockout) once. This is shared across
  // all users; only the predictions differ per user.
  const matchRows = await prisma.match.findMany({
    where: { competitionId: competition.id },
    select: {
      id: true,
      matchNumber: true,
      stage: true,
      group: true,
      homeTeamId: true,
      awayTeamId: true,
      placeholderHome: true,
      placeholderAway: true,
    },
    orderBy: { matchNumber: "asc" },
  });

  const matches: (BracketMatchInput & { group?: string | null })[] = matchRows.map((m) => ({
    id: m.id,
    matchNumber: m.matchNumber,
    stage: m.stage as string,
    group: m.group,
    homeTeamId: m.homeTeamId,
    awayTeamId: m.awayTeamId,
    placeholderHome: m.placeholderHome,
    placeholderAway: m.placeholderAway,
  }));

  const teams = await prisma.team.findMany({ select: { id: true, code: true } });
  const teamCodeById = new Map(teams.map((t) => [t.id, t.code]));

  const knockoutMatchIds = new Set(
    matchRows.filter((m) => m.stage !== "GROUP").map((m) => m.id)
  );

  const cupPredictions = await prisma.cupPrediction.findMany({
    where: { competitionId: competition.id },
    select: {
      id: true,
      matchPredictions: {
        select: {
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

  let cupPredictionsTouched = 0;
  let matchPredictionsUpdated = 0;

  for (const cp of cupPredictions) {
    const predictions: StoredMatchPrediction[] = cp.matchPredictions.map((mp) => ({
      matchId: mp.matchId,
      predictedHomeScore: mp.predictedHomeScore,
      predictedAwayScore: mp.predictedAwayScore,
      predictedHomeTeamId: mp.predictedHomeTeamId,
      predictedAwayTeamId: mp.predictedAwayTeamId,
      predictedAdvancingTeamId: mp.predictedAdvancingTeamId,
    }));

    const corrections = computeKnockoutTeamCorrections({ matches, teamCodeById, predictions });
    const diff = diffCorrections(corrections, predictions).filter((c) =>
      knockoutMatchIds.has(c.matchId)
    );

    if (diff.length === 0) continue;

    cupPredictionsTouched++;
    matchPredictionsUpdated += diff.length;

    if (!dryRun) {
      await prisma.$transaction(
        diff.map((c) =>
          prisma.matchPrediction.update({
            where: { cupPredictionId_matchId: { cupPredictionId: cp.id, matchId: c.matchId } },
            data: {
              predictedHomeTeamId: c.predictedHomeTeamId,
              predictedAwayTeamId: c.predictedAwayTeamId,
              predictedAdvancingTeamId: c.predictedAdvancingTeamId,
            },

          })
        )
      );
    }
  }

  console.log(`📝 ${dryRun ? "Would update" : "Updated"} across ${cupPredictions.length} cup predictions:`);
  console.log(`   Cup predictions affected:        ${cupPredictionsTouched}`);
  console.log(`   Match predictions ${dryRun ? "to update" : "updated"}:    ${matchPredictionsUpdated}`);
  console.log("");
  console.log(`🛡️  Untouched: all predicted scores, group match predictions, GroupPositionPrediction, AdvancementPrediction, TournamentPrediction. Nothing deleted.`);

  if (dryRun) {
    console.log(`\nℹ️  DRY RUN — no changes written. Re-run without DRY_RUN to apply.`);
  } else {
    console.log(`\n✅ Remediation complete. (Idempotent — safe to re-run.)`);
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
