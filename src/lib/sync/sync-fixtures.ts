// ─── Bootstrap Sync: Link football-data.org Matches → Our Matches ───
// Fetches all World Cup matches from football-data.org and links them
// to our existing Match records via the FootballDataMapping table.
//
// Matching strategy:
// - For group stage: match by home team code + away team code
// - For knockout: match by datetime proximity (within 24h window) + team codes if available

import { PrismaClient } from "@prisma/client";
import type { FootballDataClient } from "../football-data/client";
import { fdTeamToCode } from "../football-data/team-mapping";

interface MatchRecord {
  id: string;
  matchNumber: number;
  stage: string;
  datetime: Date;
  homeTeamId: string | null;
  awayTeamId: string | null;
  homeTeam: { code: string } | null;
  awayTeam: { code: string } | null;
}

export async function syncFixtures(
  client: FootballDataClient,
  prisma: PrismaClient
): Promise<{ linked: number; skipped: number; unmapped: string[]; pendingKnockout: number }> {
  console.log("\n🔗 Bootstrap: Linking football-data.org matches to DB matches...\n");

  const fdMatches = await client.getCompetitionMatches();

  const competition = await prisma.competition.findUnique({
    where: { name: "2026 FIFA World Cup" },
  });

  if (!competition) {
    throw new Error("Competition '2026 FIFA World Cup' not found in DB. Run seed first.");
  }

  const matches: MatchRecord[] = await prisma.match.findMany({
    where: { competitionId: competition.id },
    include: {
      homeTeam: { select: { code: true } },
      awayTeam: { select: { code: true } },
    },
    orderBy: { matchNumber: "asc" },
  });

  const teamCodeMap = await buildTeamCodeToIdMap(prisma);

  const existingMappings = await prisma.footballDataMapping.findMany();
  const mappedExternalIds = new Set(existingMappings.map((m) => m.externalMatchId));
  const mappedMatchIds = new Set(existingMappings.map((m) => m.matchId));

  let linked = 0;
  let skipped = 0;
  let pendingKnockout = 0;
  const unmapped: string[] = [];

  for (const fdMatch of fdMatches) {
    const externalMatchId = fdMatch.id;

    if (mappedExternalIds.has(externalMatchId)) {
      skipped++;
      continue;
    }

    // Knockout matches whose teams aren't decided yet have null name/tla.
    // Skip them silently — re-run bootstrap once each round is announced.
    const homeUndecided = !fdMatch.homeTeam.tla && !fdMatch.homeTeam.name;
    const awayUndecided = !fdMatch.awayTeam.tla && !fdMatch.awayTeam.name;
    if (homeUndecided || awayUndecided) {
      pendingKnockout++;
      continue;
    }

    const homeCode = fdTeamToCode(fdMatch.homeTeam);
    const awayCode = fdTeamToCode(fdMatch.awayTeam);

    if (!homeCode || !awayCode) {
      const label = `Match ${externalMatchId}: ${fdMatch.homeTeam.name ?? "?"} vs ${fdMatch.awayTeam.name ?? "?"}`;
      unmapped.push(label);
      console.warn(`⚠️ Unmapped team in: ${label}`);
      continue;
    }

    // Try to find a DB match by team codes
    let matchRecord = matches.find(
      (m) =>
        !mappedMatchIds.has(m.id) &&
        m.homeTeam?.code === homeCode &&
        m.awayTeam?.code === awayCode
    );

    // For knockout matches without teams assigned, match by datetime proximity
    if (!matchRecord) {
      const fdDate = new Date(fdMatch.utcDate);
      matchRecord = matches.find((m) => {
        if (mappedMatchIds.has(m.id)) return false;
        if (m.stage === "GROUP") return false;
        const timeDiff = Math.abs(m.datetime.getTime() - fdDate.getTime());
        const within24h = timeDiff < 24 * 60 * 60 * 1000;
        if (!within24h) return false;
        if (m.homeTeam && m.homeTeam.code !== homeCode) return false;
        if (m.awayTeam && m.awayTeam.code !== awayCode) return false;
        return true;
      });
    }

    if (!matchRecord) {
      const label = `Match ${externalMatchId}: ${fdMatch.homeTeam.name ?? "?"} (${homeCode}) vs ${fdMatch.awayTeam.name ?? "?"} (${awayCode})`;
      unmapped.push(label);
      console.warn(`⚠️ No DB match found for: ${label}`);
      continue;
    }

    await prisma.footballDataMapping.create({
      data: {
        matchId: matchRecord.id,
        externalMatchId,
      },
    });

    // For knockout matches without teams assigned, assign them now
    if (matchRecord.stage !== "GROUP" && (!matchRecord.homeTeamId || !matchRecord.awayTeamId)) {
      const homeTeamId = teamCodeMap.get(homeCode);
      const awayTeamId = teamCodeMap.get(awayCode);

      const updateData: Record<string, string> = {};
      if (!matchRecord.homeTeamId && homeTeamId) updateData.homeTeamId = homeTeamId;
      if (!matchRecord.awayTeamId && awayTeamId) updateData.awayTeamId = awayTeamId;

      if (Object.keys(updateData).length > 0) {
        await prisma.match.update({
          where: { id: matchRecord.id },
          data: updateData,
        });
        console.log(`   📝 Assigned teams to match #${matchRecord.matchNumber}: ${homeCode} vs ${awayCode}`);
      }
    }

    mappedExternalIds.add(externalMatchId);
    mappedMatchIds.add(matchRecord.id);
    linked++;

    console.log(`   ✅ Linked external match ${externalMatchId} → match #${matchRecord.matchNumber} (${homeCode} vs ${awayCode})`);
  }

  const pendingMsg = pendingKnockout > 0
    ? `, ${pendingKnockout} pending (knockout teams not yet decided)`
    : "";
  console.log(
    `\n📊 Bootstrap complete: ${linked} linked, ${skipped} already linked, ${unmapped.length} unmapped${pendingMsg}`
  );

  return { linked, skipped, unmapped, pendingKnockout };
}

async function buildTeamCodeToIdMap(prisma: PrismaClient): Promise<Map<string, string>> {
  const teams = await prisma.team.findMany({ select: { id: true, code: true } });
  return new Map(teams.map((t) => [t.code, t.id]));
}
