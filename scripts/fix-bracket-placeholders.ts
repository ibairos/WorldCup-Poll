/**
 * One-shot migration: align Match.placeholderHome / placeholderAway with
 * the FIFA Annex C bracket (`prisma/data/knockout-layout.ts`).
 *
 * Idempotent — safe to run multiple times. Only `placeholderHome` and
 * `placeholderAway` are touched. No `MatchPrediction`,
 * `GroupPositionPrediction`, `AdvancementPrediction`, or
 * `TournamentPrediction` rows are read or written.
 *
 * Usage:
 *   npx tsx scripts/fix-bracket-placeholders.ts
 *   COMPETITION_NAME="2026 FIFA World Cup" npx tsx scripts/fix-bracket-placeholders.ts
 *   npm run migrate:bracket
 *
 * The DEFAULT_COMPETITION_NAME is set to "2026 FIFA World Cup" — this is the
 * name used in the production database. Note that prisma/seed.ts currently
 * creates a competition named "2026 World Cup", so a fresh seed produces a
 * mismatch; if you reseed locally you must pass `COMPETITION_NAME="2026 World Cup"`.
 */


import { PrismaClient } from "@prisma/client";

import { KNOCKOUT_PLACEHOLDERS } from "../prisma/data/knockout-layout";

const prisma = new PrismaClient();

const DEFAULT_COMPETITION_NAME = "2026 FIFA World Cup";


interface ChangeRow {
  matchNumber: number;
  fromHome: string | null;
  toHome: string;
  fromAway: string | null;
  toAway: string;
}

async function main(): Promise<void> {
  const competitionName = process.env.COMPETITION_NAME ?? DEFAULT_COMPETITION_NAME;
  const dryRun = process.env.DRY_RUN === "1" || process.env.DRY_RUN === "true";

  console.log(`🔧 fix-bracket-placeholders.ts`);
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

  const predictionCountBefore = await prisma.matchPrediction.count({
    where: { match: { competitionId: competition.id } },
  });

  const matchNumbers = KNOCKOUT_PLACEHOLDERS.map((p) => p.matchNumber);
  const existingMatches = await prisma.match.findMany({
    where: {
      competitionId: competition.id,
      matchNumber: { in: matchNumbers },
    },
    select: {
      matchNumber: true,
      placeholderHome: true,
      placeholderAway: true,
    },
    orderBy: { matchNumber: "asc" },
  });

  const existingByNumber = new Map(existingMatches.map((m) => [m.matchNumber, m]));

  let updatedCount = 0;
  let unchangedCount = 0;
  let missingCount = 0;
  const changes: ChangeRow[] = [];

  for (const target of KNOCKOUT_PLACEHOLDERS) {
    const existing = existingByNumber.get(target.matchNumber);
    if (!existing) {
      missingCount++;
      console.warn(
        `   ⚠️ Match #${target.matchNumber} not present in DB — skipping.` +
          ` Run \`prisma db seed\` to create it.`
      );
      continue;
    }

    const sameHome = existing.placeholderHome === target.placeholderHome;
    const sameAway = existing.placeholderAway === target.placeholderAway;

    if (sameHome && sameAway) {
      unchangedCount++;
      continue;
    }

    changes.push({
      matchNumber: target.matchNumber,
      fromHome: existing.placeholderHome,
      toHome: target.placeholderHome,
      fromAway: existing.placeholderAway,
      toAway: target.placeholderAway,
    });

    if (!dryRun) {
      const result = await prisma.match.updateMany({
        where: {
          competitionId: competition.id,
          matchNumber: target.matchNumber,
        },
        data: {
          placeholderHome: target.placeholderHome,
          placeholderAway: target.placeholderAway,
        },
      });
      updatedCount += result.count;
    } else {
      updatedCount++;
    }
  }

  if (changes.length > 0) {
    console.log(`📝 Changes:`);
    for (const change of changes) {
      console.log(
        `   Match #${change.matchNumber}:\n` +
          `     home: ${JSON.stringify(change.fromHome)} → ${JSON.stringify(change.toHome)}\n` +
          `     away: ${JSON.stringify(change.fromAway)} → ${JSON.stringify(change.toAway)}`
      );
    }
    console.log("");
  }

  const predictionCountAfter = await prisma.matchPrediction.count({
    where: { match: { competitionId: competition.id } },
  });

  if (predictionCountBefore !== predictionCountAfter) {
    console.error(
      `❌ MatchPrediction row count changed (${predictionCountBefore} → ${predictionCountAfter}). ` +
        `This script must NOT touch prediction rows. Aborting.`
    );
    process.exit(2);
  }

  console.log(
    `✅ ${updatedCount} matches updated, ${unchangedCount} unchanged` +
      (missingCount > 0 ? `, ${missingCount} missing` : "")
  );
  console.log(
    `🛡️  MatchPrediction rows untouched (${predictionCountBefore} before, ${predictionCountAfter} after)`
  );
}

main()
  .catch((err) => {
    console.error("❌ Migration failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
