/**
 * Repair script for the 2026-06 stale-localStorage-poisoned predictions bug.
 *
 * Background: after the bracket-wiring fix (commit 0aebf83) and the
 * `remediate-bracket-predictions.ts` migration, users who re-submitted via the
 * wizard during the knockout re-entry window may have written CORRUPT R16+
 * predictions. The wizard's localStorage was keyed by the immutable Match.id
 * but the underlying placeholders had changed, so stale matchScores /
 * knockoutAdvancers pointed at different matchups. The wizard's resolver
 * propagated a phantom team upward (and the loser-branch shortcut silently
 * returned `sourceHome` for any non-matching advancer), and the wizard sent
 * those team ids verbatim to the server. The viewer page renders the stored
 * `predictedHomeTeam.id` directly, so the corruption is user-visible.
 *
 * What this script does, per CupPrediction:
 *
 *   1. Re-derive the EXPECTED home/away participants of every R16+ match
 *      using the new pure resolver (`src/lib/bracket-resolution.ts`), fed
 *      with the user's CORRECT post-remediation R32 picks and their stored
 *      R16+ scores/advancers.
 *
 *   2. If any R16+ MatchPrediction has predictedHome/AwayTeamId that
 *      disagrees with the re-derived expected team, mark the user as
 *      corrupt.
 *
 *   3. For corrupt users only: delete R16+ MatchPrediction, R16+
 *      AdvancementPrediction, and CHAMPION/RUNNER_UP/THIRD_PLACE
 *      TournamentPrediction rows. The user must re-enter via the wizard
 *      (which now invalidates stale localStorage via STORAGE_SCHEMA_VERSION).
 *
 * What it NEVER touches: group-stage MatchPredictions (1–72), R32
 * MatchPredictions (73–88), R32 AdvancementPredictions, GroupPositionPrediction,
 * GOLDEN_BOOT, GOLDEN_BALL.
 *
 * Idempotency: stamps `Competition.staleStatePurgedAt` on completion. Re-runs
 * are no-ops unless FORCE=1 (which proceeds with a warning — repeating a
 * predicate-driven delete is safe; rows already gone stay gone).
 *
 * Pre-flight: refuses to run if `Competition.bracketRemediatedAt` is null
 * (this script assumes the remediation already moved R32 onto the new layout).
 *
 * Usage:
 *   DRY_RUN=1 npx tsx scripts/purge-stale-state-rewrites.ts   # preview
 *   npx tsx scripts/purge-stale-state-rewrites.ts             # apply
 *   COMPETITION_NAME="2026 FIFA World Cup" npx tsx scripts/purge-stale-state-rewrites.ts
 *   FORCE=1 ...                                                # bypass the idempotency guard
 *
 * In production (Docker):
 *   docker compose -f docker-compose.prod.yml --env-file .env.production exec \
 *     -u root app npx tsx scripts/purge-stale-state-rewrites.ts
 */

import { PrismaClient } from "@prisma/client";

import {
  resolveKnockoutTeam,
  type BracketMatchInput,
  type ScoreEntry,
} from "../src/lib/bracket-resolution";
import { R16_ONWARD_MATCH_NUMBERS } from "../src/lib/bracket-remediation";

const prisma = new PrismaClient();

const DEFAULT_COMPETITION_NAME = "2026 FIFA World Cup";

const R16_ONWARD_MATCH_NUMBERS_ARR = [...R16_ONWARD_MATCH_NUMBERS];

async function main(): Promise<void> {
  const competitionName = process.env.COMPETITION_NAME ?? DEFAULT_COMPETITION_NAME;
  const dryRun = process.env.DRY_RUN === "1" || process.env.DRY_RUN === "true";
  const force = process.env.FORCE === "1" || process.env.FORCE === "true";

  console.log(`🧹 purge-stale-state-rewrites.ts`);
  console.log(`   Competition: "${competitionName}"`);
  console.log(`   Mode:        ${dryRun ? "DRY RUN (no writes)" : "WRITE"}${force ? " (FORCE)" : ""}`);
  console.log("");

  const competition = await prisma.competition.findUnique({
    where: { name: competitionName },
    select: {
      id: true,
      name: true,
      bracketRemediatedAt: true,
      staleStatePurgedAt: true,
    },
  });

  if (!competition) {
    console.error(
      `❌ Competition "${competitionName}" not found. Set COMPETITION_NAME or run \`prisma db seed\` first.`,
    );
    process.exit(1);
  }

  if (competition.bracketRemediatedAt === null) {
    console.error(
      `❌ Competition has not been remediated yet (bracketRemediatedAt is null). ` +
        `Run scripts/remediate-bracket-predictions.ts first.`,
    );
    process.exit(2);
  }

  if (competition.staleStatePurgedAt !== null && !force) {
    console.log(
      `✅ Already purged (Competition.staleStatePurgedAt = ${competition.staleStatePurgedAt.toISOString()}) — nothing to do. ` +
        `(Use FORCE=1 to re-run; deletes are predicate-driven so re-running is safe.)`,
    );
    return;
  }
  if (competition.staleStatePurgedAt !== null && force) {
    console.warn(
      `⚠️  Already purged but FORCE=1 set. Proceeding — re-running this predicate-driven ` +
        `purge is safe (already-gone rows stay gone).`,
    );
  }

  // ── Load all knockout matches for resolver context ───────
  const knockoutMatches = await prisma.match.findMany({
    where: {
      competitionId: competition.id,
      stage: { not: "GROUP" },
    },
    select: {
      id: true,
      matchNumber: true,
      stage: true,
      homeTeamId: true,
      awayTeamId: true,
      placeholderHome: true,
      placeholderAway: true,
    },
  });

  // ── Iterate cup predictions ──────────────────────────────
  const cupPredictions = await prisma.cupPrediction.findMany({
    where: { competitionId: competition.id },
    select: {
      id: true,
      matchPredictions: {
        where: { match: { stage: { not: "GROUP" } } },
        select: {
          id: true,
          matchId: true,
          predictedHomeScore: true,
          predictedAwayScore: true,
          predictedHomeTeamId: true,
          predictedAwayTeamId: true,
          predictedAdvancingTeamId: true,
          match: {
            select: { id: true, matchNumber: true, stage: true },
          },
        },
      },
      advancementPredictions: {
        where: { stage: { in: ["ROUND_OF_16", "QUARTER_FINAL", "SEMI_FINAL", "FINAL"] } },
        select: { id: true },
      },
      tournamentPredictions: {
        where: { type: { in: ["CHAMPION", "RUNNER_UP", "THIRD_PLACE"] } },
        select: { id: true },
      },
    },
  });

  let scanned = 0;
  let alreadyClean = 0;
  let flaggedAndPurged = 0;
  let mpDeleted = 0;
  let advDeleted = 0;
  let tpDeleted = 0;

  for (const cp of cupPredictions) {
    scanned++;

    const r16OnwardMps = cp.matchPredictions.filter((mp) =>
      R16_ONWARD_MATCH_NUMBERS_ARR.includes(mp.match.matchNumber),
    );

    const hasAnyR16Onward =
      r16OnwardMps.length > 0 ||
      cp.advancementPredictions.length > 0 ||
      cp.tournamentPredictions.length > 0;
    if (!hasAnyR16Onward) {
      alreadyClean++;
      continue;
    }

    // Build per-user resolver context.
    const matchScores: Record<string, ScoreEntry> = {};
    const advancers: Record<string, string> = {};
    for (const mp of cp.matchPredictions) {
      matchScores[mp.matchId] = {
        homeScore: mp.predictedHomeScore,
        awayScore: mp.predictedAwayScore,
      };
      if (mp.predictedAdvancingTeamId) {
        advancers[mp.matchId] = mp.predictedAdvancingTeamId;
      }
    }

    // Synthesize resolver input matches. R32 entries get their concrete teams
    // filled from this user's stored R32 predictedHome/AwayTeamId so the
    // resolver's R32 branch returns those team ids directly. R16+ entries
    // keep their placeholders so the resolver walks the bracket.
    const resolverMatches: BracketMatchInput[] = knockoutMatches.map((m) => {
      if (m.stage === "ROUND_OF_32") {
        const stored = cp.matchPredictions.find((mp) => mp.matchId === m.id);
        return {
          id: m.id,
          matchNumber: m.matchNumber,
          stage: m.stage,
          homeTeamId: stored?.predictedHomeTeamId ?? null,
          awayTeamId: stored?.predictedAwayTeamId ?? null,
          // null placeholders force the R32 branch to return homeTeamId/awayTeamId.
          placeholderHome: null,
          placeholderAway: null,
        };
      }
      return {
        id: m.id,
        matchNumber: m.matchNumber,
        stage: m.stage,
        homeTeamId: m.homeTeamId,
        awayTeamId: m.awayTeamId,
        placeholderHome: m.placeholderHome,
        placeholderAway: m.placeholderAway,
      };
    });

    const emptyR32Map = new Map<string, string>();

    let isCorrupt = false;
    for (const mp of r16OnwardMps) {
      const m = resolverMatches.find((x) => x.id === mp.matchId);
      if (!m) continue;
      const expectedHome = resolveKnockoutTeam(m, "home", resolverMatches, matchScores, advancers, emptyR32Map);
      const expectedAway = resolveKnockoutTeam(m, "away", resolverMatches, matchScores, advancers, emptyR32Map);
      if (
        expectedHome !== mp.predictedHomeTeamId ||
        expectedAway !== mp.predictedAwayTeamId
      ) {
        isCorrupt = true;
        break;
      }
    }

    if (!isCorrupt) {
      alreadyClean++;
      continue;
    }

    flaggedAndPurged++;
    const localMpCount = r16OnwardMps.length;
    const localAdvCount = cp.advancementPredictions.length;
    const localTpCount = cp.tournamentPredictions.length;

    if (dryRun) {
      mpDeleted += localMpCount;
      advDeleted += localAdvCount;
      tpDeleted += localTpCount;
      continue;
    }

    await prisma.$transaction(async (tx) => {
      const mpRes = await tx.matchPrediction.deleteMany({
        where: {
          cupPredictionId: cp.id,
          match: { matchNumber: { in: R16_ONWARD_MATCH_NUMBERS_ARR } },
        },
      });
      const advRes = await tx.advancementPrediction.deleteMany({
        where: {
          cupPredictionId: cp.id,
          stage: { in: ["ROUND_OF_16", "QUARTER_FINAL", "SEMI_FINAL", "FINAL"] },
        },
      });
      const tpRes = await tx.tournamentPrediction.deleteMany({
        where: {
          cupPredictionId: cp.id,
          type: { in: ["CHAMPION", "RUNNER_UP", "THIRD_PLACE"] },
        },
      });
      mpDeleted += mpRes.count;
      advDeleted += advRes.count;
      tpDeleted += tpRes.count;
    });
  }

  // ── Stamp the idempotency marker. ────────────────────────
  if (!dryRun) {
    await prisma.competition.update({
      where: { id: competition.id },
      data: { staleStatePurgedAt: new Date() },
    });
  }

  // ── Report ───────────────────────────────────────────────
  console.log(`📝 ${dryRun ? "Would purge" : "Purged"} R16+ data for users with stale-state-poisoned predictions:`);
  console.log(`   Cup predictions scanned:                     ${scanned}`);
  console.log(`   Already clean (no purge needed):             ${alreadyClean}`);
  console.log(`   Flagged as corrupt and ${dryRun ? "would purge" : "purged"}: ${flaggedAndPurged}`);
  console.log(`   R16→Final match predictions ${dryRun ? "to delete" : "deleted"}: ${mpDeleted}`);
  console.log(`   R16+ advancement rows ${dryRun ? "to delete" : "deleted"}:        ${advDeleted}`);
  console.log(`   CHAMPION/RUNNER_UP/THIRD tournament ${dryRun ? "to delete" : "deleted"}: ${tpDeleted}`);
  console.log("");
  console.log(`🛡️  Untouched: group match predictions (1-72), R32 match predictions (73-88), R32 advancement, GroupPositionPrediction, GOLDEN_BOOT/BALL.`);

  if (dryRun) {
    console.log(`\nℹ️  DRY RUN — no changes written. Re-run without DRY_RUN to apply.`);
  } else {
    console.log(`\n✅ Purge complete. Competition.staleStatePurgedAt stamped.`);
    console.log(
      `\nNext: notify affected users via the existing knockout re-entry banner ` +
        `that their R16-onward picks were cleared and they need to re-enter.`,
    );
  }
}

main()
  .catch((err) => {
    console.error("❌ Purge failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
