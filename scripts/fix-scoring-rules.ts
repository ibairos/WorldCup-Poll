/**
 * One-shot migration: align ScoringRule rows with the canonical values in
 * `prisma/data/scoring-rules.ts`.
 *
 * Why this exists: databases seeded before the scoring rebalance (commit
 * eda8fa5) still hold stale point values — most visibly `GROUP_EXACT_SCORE=1`
 * instead of `2`, so an exact group prediction scored 2 (1 outcome + 1 exact)
 * instead of the intended 3. This script upserts every canonical rule and
 * removes legacy rules the engine no longer reads.
 *
 * Idempotent — safe to run multiple times. Only the `ScoringRule` table is
 * touched. No `MatchPrediction`, `GroupPositionPrediction`,
 * `AdvancementPrediction`, `TournamentPrediction`, or `CupPrediction` rows are
 * read or written — a row-count guard aborts if any prediction count changes.
 *
 * IMPORTANT: This script does NOT re-score existing predictions. After running
 * it, trigger a re-score (admin panel "rescore" button →
 * `rescoreCompetitionAction` / `scoreAllForCompetition`) so stored
 * `pointsEarned` / `totalPoints` reflect the corrected rules.
 *
 * Usage (local dev):
 *   npx tsx scripts/fix-scoring-rules.ts
 *   DRY_RUN=1 npx tsx scripts/fix-scoring-rules.ts
 *   COMPETITION_NAME="2026 FIFA World Cup" npx tsx scripts/fix-scoring-rules.ts
 *   npm run fix:scoring-rules
 *
 * Usage (production — standalone Docker image, tsx is installed globally):
 *   # Dry run (preview, no writes)
 *   docker compose -f docker-compose.prod.yml --env-file .env.production exec -u root app \
 *     env DRY_RUN=1 tsx scripts/fix-scoring-rules.ts
 *   # Apply
 *   docker compose -f docker-compose.prod.yml --env-file .env.production exec -u root app \
 *     tsx scripts/fix-scoring-rules.ts
 *
 * After applying, re-score the competition (admin → "rescore") so stored
 * pointsEarned / totalPoints reflect the corrected rules.
 */

import { PrismaClient } from "@prisma/client";

import { SCORING_RULES, ORPHAN_RULE_NAMES } from "../prisma/data/scoring-rules";

const prisma = new PrismaClient();

const DEFAULT_COMPETITION_NAME = "2026 FIFA World Cup";

interface RuleChange {
  name: string;
  from: number | null;
  to: number;
}

async function main(): Promise<void> {
  const competitionName = process.env.COMPETITION_NAME ?? DEFAULT_COMPETITION_NAME;
  const dryRun = process.env.DRY_RUN === "1" || process.env.DRY_RUN === "true";

  console.log(`🔧 fix-scoring-rules.ts`);
  console.log(`   Competition: "${competitionName}"`);
  console.log(`   Mode:        ${dryRun ? "DRY RUN (no writes)" : "WRITE"}`);
  console.log("");

  const competition = await prisma.competition.findUnique({
    where: { name: competitionName },
    select: { id: true, name: true },
  });

  if (!competition) {
    console.error(
      `❌ Competition "${competitionName}" not found. ` +
        `Set COMPETITION_NAME env var or run \`prisma db seed\` first.`
    );
    process.exit(1);
  }

  // Prediction-count safety snapshot (must be unchanged at the end).
  const [
    matchPredBefore,
    groupPosPredBefore,
    advancementPredBefore,
    tournamentPredBefore,
    cupPredBefore,
  ] = await Promise.all([
    prisma.matchPrediction.count(),
    prisma.groupPositionPrediction.count(),
    prisma.advancementPrediction.count(),
    prisma.tournamentPrediction.count(),
    prisma.cupPrediction.count(),
  ]);

  const existingRules = await prisma.scoringRule.findMany({
    where: { competitionId: competition.id },
    select: { name: true, points: true },
  });
  const existingByName = new Map(existingRules.map((r) => [r.name, r.points]));

  const created: RuleChange[] = [];
  const updated: RuleChange[] = [];
  let unchanged = 0;

  for (const rule of SCORING_RULES) {
    const current = existingByName.get(rule.name);

    if (current === undefined) {
      created.push({ name: rule.name, from: null, to: rule.points });
    } else if (current !== rule.points) {
      updated.push({ name: rule.name, from: current, to: rule.points });
    } else {
      unchanged++;
      continue;
    }

    if (!dryRun) {
      await prisma.scoringRule.upsert({
        where: {
          competitionId_name: {
            competitionId: competition.id,
            name: rule.name,
          },
        },
        update: { points: rule.points },
        create: {
          competitionId: competition.id,
          name: rule.name,
          points: rule.points,
        },
      });
    }
  }

  // Remove legacy rules the engine no longer reads.
  const orphansPresent = existingRules
    .filter((r) => ORPHAN_RULE_NAMES.includes(r.name))
    .map((r) => r.name);

  if (!dryRun && orphansPresent.length > 0) {
    await prisma.scoringRule.deleteMany({
      where: {
        competitionId: competition.id,
        name: { in: orphansPresent },
      },
    });
  }

  // Report.
  if (created.length > 0) {
    console.log(`📝 Created rules:`);
    for (const c of created) {
      console.log(`   + ${c.name} = ${c.to}`);
    }
    console.log("");
  }

  if (updated.length > 0) {
    console.log(`📝 Updated rules:`);
    for (const u of updated) {
      console.log(`   ~ ${u.name}: ${u.from} → ${u.to}`);
    }
    console.log("");
  }

  if (orphansPresent.length > 0) {
    console.log(`🗑️  ${dryRun ? "Would delete" : "Deleted"} legacy rules:`);
    for (const name of orphansPresent) {
      console.log(`   - ${name}`);
    }
    console.log("");
  }

  // Prediction-count guard.
  const [
    matchPredAfter,
    groupPosPredAfter,
    advancementPredAfter,
    tournamentPredAfter,
    cupPredAfter,
  ] = await Promise.all([
    prisma.matchPrediction.count(),
    prisma.groupPositionPrediction.count(),
    prisma.advancementPrediction.count(),
    prisma.tournamentPrediction.count(),
    prisma.cupPrediction.count(),
  ]);

  const countsUnchanged =
    matchPredBefore === matchPredAfter &&
    groupPosPredBefore === groupPosPredAfter &&
    advancementPredBefore === advancementPredAfter &&
    tournamentPredBefore === tournamentPredAfter &&
    cupPredBefore === cupPredAfter;

  if (!countsUnchanged) {
    console.error(
      `❌ Prediction row counts changed — this script must NOT touch predictions. Aborting.\n` +
        `   matchPrediction:           ${matchPredBefore} → ${matchPredAfter}\n` +
        `   groupPositionPrediction:   ${groupPosPredBefore} → ${groupPosPredAfter}\n` +
        `   advancementPrediction:     ${advancementPredBefore} → ${advancementPredAfter}\n` +
        `   tournamentPrediction:      ${tournamentPredBefore} → ${tournamentPredAfter}\n` +
        `   cupPrediction:             ${cupPredBefore} → ${cupPredAfter}`
    );
    process.exit(2);
  }

  console.log(
    `✅ ${created.length} created, ${updated.length} updated, ${unchanged} unchanged` +
      (orphansPresent.length > 0 ? `, ${orphansPresent.length} legacy removed` : "")
  );
  console.log(`🛡️  Prediction rows untouched.`);

  if (dryRun) {
    console.log(`\nℹ️  DRY RUN — no changes written. Re-run without DRY_RUN to apply.`);
  } else if (created.length > 0 || updated.length > 0) {
    console.log(
      `\n⚠️  Rules changed. Now re-score the competition (admin → "rescore", or ` +
        `scoreAllForCompetition) so stored points reflect the corrected rules.`
    );
  }
}

main()
  .catch((err) => {
    console.error("❌ Migration failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
