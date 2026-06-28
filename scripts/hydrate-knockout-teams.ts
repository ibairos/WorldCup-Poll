/**
 * Idempotent hydration of `Match.homeTeamId` / `Match.awayTeamId` on knockout
 * matches whose participants are now derivable from the current tournament
 * state.
 *
 *   - Round of 32 is filled from actual group standings once the group stage
 *     is complete (uses the same FIFA Annex C third-place routing as the
 *     prediction wizard).
 *   - Later rounds + the third-place playoff are propagated from completed
 *     source matches' actual participants and results.
 *
 * Safe to re-run: it only ever fills slots that are currently `null`. Manual
 * `assignKnockoutTeamAction` calls (and any teams already set by the football-
 * data.org sync) are never overwritten.
 *
 * Usage:
 *   DRY_RUN=1 npx tsx scripts/hydrate-knockout-teams.ts          # preview only
 *   npx tsx scripts/hydrate-knockout-teams.ts                    # apply
 *   COMPETITION_NAME="2026 FIFA World Cup" npx tsx scripts/hydrate-knockout-teams.ts
 *
 * In production (Docker):
 *   docker compose -f docker-compose.prod.yml --env-file .env.production exec \
 *     -u root app npx tsx scripts/hydrate-knockout-teams.ts
 */

import { PrismaClient } from "@prisma/client";

import { computeKnockoutHydration } from "../src/lib/knockout-hydration";

const prisma = new PrismaClient();

const DEFAULT_COMPETITION_NAME = "2026 FIFA World Cup";

async function main(): Promise<void> {
  const competitionName = process.env.COMPETITION_NAME ?? DEFAULT_COMPETITION_NAME;
  const dryRun = process.env.DRY_RUN === "1" || process.env.DRY_RUN === "true";

  const competition = await prisma.competition.findUnique({
    where: { name: competitionName },
    select: { id: true, name: true },
  });
  if (!competition) {
    console.error(`❌ Competition "${competitionName}" not found.`);
    process.exit(1);
  }

  const [matches, teams] = await Promise.all([
    prisma.match.findMany({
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
        homeScore: true,
        awayScore: true,
        advancingTeamId: true,
      },
      orderBy: { matchNumber: "asc" },
    }),
    prisma.team.findMany({ select: { id: true, code: true } }),
  ]);

  const teamCodeById = new Map(teams.map((t) => [t.id, t.code]));
  const updates = computeKnockoutHydration(matches, teamCodeById);

  if (updates.length === 0) {
    console.log("✅ Nothing to hydrate — every derivable knockout slot is already filled.");
    return;
  }

  const matchById = new Map(matches.map((m) => [m.id, m]));

  console.log(`${dryRun ? "🔍 DRY RUN" : "📝 Applying"} ${updates.length} knockout team assignment${updates.length === 1 ? "" : "s"}:\n`);
  for (const u of updates) {
    const m = matchById.get(u.matchId);
    if (!m) continue;
    const parts: string[] = [];
    if (u.homeTeamId) {
      const code = teamCodeById.get(u.homeTeamId) ?? u.homeTeamId;
      parts.push(`home=${code} (was "${m.placeholderHome ?? "—"}")`);
    }
    if (u.awayTeamId) {
      const code = teamCodeById.get(u.awayTeamId) ?? u.awayTeamId;
      parts.push(`away=${code} (was "${m.placeholderAway ?? "—"}")`);
    }
    console.log(`   #${m.matchNumber} (${m.stage}): ${parts.join(", ")}`);
  }

  if (dryRun) {
    console.log("\n(DRY_RUN — no DB writes performed.)");
    return;
  }

  await prisma.$transaction(
    updates.map((u) =>
      prisma.match.update({
        where: { id: u.matchId },
        data: {
          ...(u.homeTeamId ? { homeTeamId: u.homeTeamId } : {}),
          ...(u.awayTeamId ? { awayTeamId: u.awayTeamId } : {}),
        },
      }),
    ),
  );

  console.log(`\n✅ Wrote ${updates.length} update${updates.length === 1 ? "" : "s"}.`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
