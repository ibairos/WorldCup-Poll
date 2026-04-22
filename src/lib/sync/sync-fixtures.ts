// ─── Bootstrap Sync: Link API-Football Fixtures → Our Matches ───
// Fetches all World Cup fixtures from API-Football and links them
// to our existing Match records via the ApiFootballMapping table.
//
// Matching strategy:
// - For group stage: match by home team code + away team code
// - For knockout: match by datetime proximity (within 24h window) + team codes if available
// - Falls back to datetime-only matching for unassigned knockout matches

import { PrismaClient } from "@prisma/client";
import type { ApiFootballClient } from "../api-football/client";
import { apiTeamNameToCode } from "../api-football/team-mapping";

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
  client: ApiFootballClient,
  prisma: PrismaClient
): Promise<{ linked: number; skipped: number; unmapped: string[] }> {
  console.log("\n🔗 Bootstrap: Linking API-Football fixtures to DB matches...\n");

  const fixtures = await client.getFixtures();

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

  const existingMappings = await prisma.apiFootballMapping.findMany();
  const mappedFixtureIds = new Set(existingMappings.map((m) => m.fixtureId));
  const mappedMatchIds = new Set(existingMappings.map((m) => m.matchId));

  let linked = 0;
  let skipped = 0;
  const unmapped: string[] = [];

  for (const fixture of fixtures) {
    const fixtureId = fixture.fixture.id;

    if (mappedFixtureIds.has(fixtureId)) {
      skipped++;
      continue;
    }

    const homeCode = apiTeamNameToCode(fixture.teams.home.name);
    const awayCode = apiTeamNameToCode(fixture.teams.away.name);

    if (!homeCode || !awayCode) {
      const label = `Fixture ${fixtureId}: ${fixture.teams.home.name} vs ${fixture.teams.away.name}`;
      unmapped.push(label);
      console.warn(`⚠️ Unmapped team in: ${label}`);
      continue;
    }

    // Try to find a match by team codes
    let matchRecord = matches.find(
      (m) =>
        !mappedMatchIds.has(m.id) &&
        m.homeTeam?.code === homeCode &&
        m.awayTeam?.code === awayCode
    );

    // For knockout matches where teams may not be assigned yet, try datetime proximity
    if (!matchRecord) {
      const fixtureDate = new Date(fixture.fixture.date);
      matchRecord = matches.find((m) => {
        if (mappedMatchIds.has(m.id)) return false;
        if (m.stage === "GROUP") return false;
        const timeDiff = Math.abs(m.datetime.getTime() - fixtureDate.getTime());
        const within24h = timeDiff < 24 * 60 * 60 * 1000;
        if (!within24h) return false;
        // If this match has teams assigned, they must match
        if (m.homeTeam && m.homeTeam.code !== homeCode) return false;
        if (m.awayTeam && m.awayTeam.code !== awayCode) return false;
        return true;
      });
    }

    if (!matchRecord) {
      const label = `Fixture ${fixtureId}: ${fixture.teams.home.name} (${homeCode}) vs ${fixture.teams.away.name} (${awayCode})`;
      unmapped.push(label);
      console.warn(`⚠️ No DB match found for: ${label}`);
      continue;
    }

    await prisma.apiFootballMapping.create({
      data: {
        matchId: matchRecord.id,
        fixtureId,
      },
    });

    // If knockout match doesn't have teams assigned yet, assign them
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

    mappedFixtureIds.add(fixtureId);
    mappedMatchIds.add(matchRecord.id);
    linked++;

    console.log(`   ✅ Linked fixture ${fixtureId} → match #${matchRecord.matchNumber} (${homeCode} vs ${awayCode})`);
  }

  console.log(`\n📊 Bootstrap complete: ${linked} linked, ${skipped} already linked, ${unmapped.length} unmapped`);

  return { linked, skipped, unmapped };
}

async function buildTeamCodeToIdMap(prisma: PrismaClient): Promise<Map<string, string>> {
  const teams = await prisma.team.findMany({ select: { id: true, code: true } });
  return new Map(teams.map((t) => [t.code, t.id]));
}
