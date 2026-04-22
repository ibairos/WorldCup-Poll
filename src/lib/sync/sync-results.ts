// ─── Results Sync: Update Finished Matches + Goals ──────
// Fetches finished fixtures from API-Football and updates our Match rows
// with scores, then fetches events and persists goalscorers.
//
// Idempotent: re-running produces the same DB state.
// Partial-failure safe: scores are saved even if goal sync fails.

import { PrismaClient, GoalType } from "@prisma/client";
import type { ApiFootballClient } from "../api-football/client";
import { normalizeFixtureResult, normalizeGoalEvents } from "../api-football/normalizer";
import type { NormalizedMatchResult } from "../api-football/normalizer";
import { apiTeamNameToCode } from "../api-football/team-mapping";
import { findBestPlayerMatch } from "../api-football/player-matcher";
import { scoreAllForCompetition } from "../scoring";

interface MappedMatch {
  matchId: string;
  fixtureId: number;
  matchNumber: number;
  competitionId: string;
  stage: string;
  homeScore: number | null;
  homeTeamId: string | null;
  awayTeamId: string | null;
}

export async function syncResults(
  client: ApiFootballClient,
  prisma: PrismaClient,
  options: { fixtureId?: number } = {}
): Promise<{ updated: number; goalsUpdated: number; skipped: number; errors: string[] }> {
  console.log("\n📊 Syncing match results...\n");

  // Fetch finished fixtures: FT, AET, PEN
  const fixtures = options.fixtureId
    ? await client.getFixtures().then((all) => all.filter((f) => f.fixture.id === options.fixtureId))
    : await client.getFixtures("FT-AET-PEN");

  const competition = await prisma.competition.findUnique({
    where: { name: "2026 FIFA World Cup" },
  });

  if (!competition) {
    throw new Error("Competition '2026 FIFA World Cup' not found in DB. Run seed first.");
  }

  // Load all mappings
  const mappings = await prisma.apiFootballMapping.findMany({
    include: {
      match: {
        select: {
          id: true,
          matchNumber: true,
          competitionId: true,
          stage: true,
          homeScore: true,
          homeTeamId: true,
          awayTeamId: true,
        },
      },
    },
  });

  const fixtureToMatch = new Map<number, MappedMatch>();
  for (const mapping of mappings) {
    fixtureToMatch.set(mapping.fixtureId, {
      matchId: mapping.match.id,
      fixtureId: mapping.fixtureId,
      matchNumber: mapping.match.matchNumber,
      competitionId: mapping.match.competitionId,
      stage: mapping.match.stage,
      homeScore: mapping.match.homeScore,
      homeTeamId: mapping.match.homeTeamId,
      awayTeamId: mapping.match.awayTeamId,
    });
  }

  // Build team code → ID map
  const teams = await prisma.team.findMany({ select: { id: true, code: true } });
  const teamCodeToId = new Map(teams.map((t) => [t.code, t.id]));

  let updated = 0;
  let goalsUpdated = 0;
  let skipped = 0;
  const errors: string[] = [];
  const competitionsToRescore = new Set<string>();

  for (const fixture of fixtures) {
    const result = normalizeFixtureResult(fixture);
    if (!result) {
      skipped++;
      continue;
    }

    const mapped = fixtureToMatch.get(result.fixtureId);
    if (!mapped) {
      console.warn(`⚠️ No mapping for fixture ${result.fixtureId} (${result.homeTeamName} vs ${result.awayTeamName}). Run bootstrap first.`);
      skipped++;
      continue;
    }

    // Update match scores
    try {
      const scoreChanged = await updateMatchScores(prisma, mapped, result, teamCodeToId);
      if (scoreChanged) {
        updated++;
        competitionsToRescore.add(mapped.competitionId);
        console.log(`   ✅ Match #${mapped.matchNumber}: ${result.homeScore}-${result.awayScore} (${result.status})`);
      } else {
        console.log(`   ⏭️ Match #${mapped.matchNumber}: already up to date`);
        skipped++;
      }
    } catch (e) {
      const msg = `Failed to update scores for match #${mapped.matchNumber}: ${e instanceof Error ? e.message : e}`;
      console.error(`   ❌ ${msg}`);
      errors.push(msg);
      continue;
    }

    // Sync goals (separate try/catch — score is already saved)
    try {
      const goalCount = await syncGoalsForMatch(client, prisma, mapped, result, teamCodeToId);
      goalsUpdated += goalCount;
    } catch (e) {
      const msg = `Failed to sync goals for match #${mapped.matchNumber}: ${e instanceof Error ? e.message : e}`;
      console.error(`   ⚠️ ${msg} (scores were saved)`);
      errors.push(msg);
    }
  }

  // Rescore all affected competitions
  for (const competitionId of competitionsToRescore) {
    console.log(`\n🏆 Rescoring competition ${competitionId}...`);
    try {
      const result = await scoreAllForCompetition(competitionId);
      console.log(`   ✅ Rescored: ${JSON.stringify(result)}`);
    } catch (e) {
      const msg = `Failed to rescore competition: ${e instanceof Error ? e.message : e}`;
      console.error(`   ❌ ${msg}`);
      errors.push(msg);
    }
  }

  console.log(`\n📊 Results sync complete: ${updated} updated, ${goalsUpdated} goals synced, ${skipped} skipped, ${errors.length} errors`);

  return { updated, goalsUpdated, skipped, errors };
}

// ─── Update match scores ────────────────────────────────

async function updateMatchScores(
  prisma: PrismaClient,
  mapped: MappedMatch,
  result: NormalizedMatchResult,
  teamCodeToId: Map<string, string>
): Promise<boolean> {
  // Determine advancing team for knockout draws
  let advancingTeamId: string | null = null;

  if (mapped.stage !== "GROUP" && result.winnerTeamName) {
    const winnerCode = apiTeamNameToCode(result.winnerTeamName);
    if (winnerCode) {
      advancingTeamId = teamCodeToId.get(winnerCode) ?? null;
    }
  }

  // Check if anything actually changed
  const match = await prisma.match.findUnique({ where: { id: mapped.matchId } });
  if (!match) return false;

  const noChange =
    match.homeScore === result.homeScore &&
    match.awayScore === result.awayScore &&
    match.homeExtraTimeScore === result.homeExtraTimeScore &&
    match.awayExtraTimeScore === result.awayExtraTimeScore &&
    match.homePenaltyScore === result.homePenaltyScore &&
    match.awayPenaltyScore === result.awayPenaltyScore &&
    match.advancingTeamId === advancingTeamId;

  if (noChange) return false;

  await prisma.match.update({
    where: { id: mapped.matchId },
    data: {
      homeScore: result.homeScore,
      awayScore: result.awayScore,
      homeExtraTimeScore: result.homeExtraTimeScore,
      awayExtraTimeScore: result.awayExtraTimeScore,
      homePenaltyScore: result.homePenaltyScore,
      awayPenaltyScore: result.awayPenaltyScore,
      advancingTeamId,
    },
  });

  return true;
}

// ─── Sync goals for a match ─────────────────────────────

async function syncGoalsForMatch(
  client: ApiFootballClient,
  prisma: PrismaClient,
  mapped: MappedMatch,
  result: NormalizedMatchResult,
  teamCodeToId: Map<string, string>
): Promise<number> {
  const events = await client.getFixtureEvents(mapped.fixtureId);
  const normalizedGoals = normalizeGoalEvents(events, result.status);

  if (normalizedGoals.length === 0) {
    console.log(`   📝 No goals to sync for match #${mapped.matchNumber}`);
    return 0;
  }

  // Load players for both teams
  const teamIds = [mapped.homeTeamId, mapped.awayTeamId].filter(Boolean) as string[];
  const players = await prisma.player.findMany({
    where: { teamId: { in: teamIds } },
    select: { id: true, name: true, teamId: true },
  });

  // Build goal records
  const goalRecords: { playerId: string; minute: number; type: GoalType }[] = [];
  const unmatchedPlayers: string[] = [];

  for (const goal of normalizedGoals) {
    const teamCode = apiTeamNameToCode(goal.teamName);
    const teamId = teamCode ? teamCodeToId.get(teamCode) : null;

    if (!teamId) {
      unmatchedPlayers.push(`${goal.playerName} (unknown team: ${goal.teamName})`);
      continue;
    }

    // For own goals, the scorer is credited to the opposing team's player
    // but the event team is the team that benefited. The player belongs to
    // the opposing team. We match against players from all match teams.
    const teamPlayers = goal.type === "OWN_GOAL"
      ? players
      : players.filter((p) => p.teamId === teamId);

    const matchResult = findBestPlayerMatch(goal.playerName, teamPlayers);

    if (!matchResult) {
      unmatchedPlayers.push(`${goal.playerName} (${goal.teamName}, min ${goal.minute})`);
      continue;
    }

    goalRecords.push({
      playerId: matchResult.player.id,
      minute: goal.minute,
      type: goal.type,
    });
  }

  if (unmatchedPlayers.length > 0) {
    console.warn(`   ⚠️ Unmatched goalscorers for match #${mapped.matchNumber}: ${unmatchedPlayers.join(", ")}`);
  }

  if (goalRecords.length === 0) {
    return 0;
  }

  // Transactional delete-and-replace for idempotency
  await prisma.$transaction([
    prisma.goal.deleteMany({ where: { matchId: mapped.matchId } }),
    ...goalRecords.map((g) =>
      prisma.goal.create({
        data: {
          matchId: mapped.matchId,
          playerId: g.playerId,
          minute: g.minute,
          type: g.type,
        },
      })
    ),
  ]);

  console.log(`   ⚽ ${goalRecords.length} goals synced for match #${mapped.matchNumber}`);
  return goalRecords.length;
}
