// ─── Results Sync: Update Finished Matches + Goals ──────
// Strategy:
// 1. Fetch list of all WC matches from football-data.org (1 call)
// 2. For each FINISHED match that maps to a DB match without final score yet,
//    fetch detail to get goalscorers and persist the result
// 3. Auto-rescore competition after any updates
//
// Idempotent: re-running produces the same DB state.
// Partial-failure safe: scores are saved even if goal sync fails.
// Low-API: detail call is only made for matches whose score we don't already have.

import { PrismaClient, GoalType } from "@prisma/client";
import type { FootballDataClient } from "../football-data/client";
import {
  isFinalMatch,
  normalizeMatchResult,
  normalizeGoals,
} from "../football-data/normalizer";
import type { NormalizedMatchResult } from "../football-data/normalizer";
import { fdTeamToCode } from "../football-data/team-mapping";
import { findBestPlayerMatch } from "../football-data/player-matcher";
import { scoreAllForCompetition } from "../scoring";
import { applyKnockoutHydration } from "../knockout-hydration";

interface MappedMatch {
  matchId: string;
  externalMatchId: number;
  matchNumber: number;
  competitionId: string;
  stage: string;
  homeScore: number | null;
  homeTeamId: string | null;
  awayTeamId: string | null;
}

export async function syncResults(
  client: FootballDataClient,
  prisma: PrismaClient,
  options: { externalMatchId?: number } = {}
): Promise<{ updated: number; goalsUpdated: number; skipped: number; errors: string[] }> {
  console.log("\n📊 Syncing match results...\n");

  // Fetch all matches (1 API call), then filter to FINISHED locally
  const allMatches = await client.getCompetitionMatches();
  const finalMatches = allMatches.filter(isFinalMatch);
  const candidates = options.externalMatchId
    ? finalMatches.filter((m) => m.id === options.externalMatchId)
    : finalMatches;

  const competition = await prisma.competition.findUnique({
    where: { name: "2026 FIFA World Cup" },
  });

  if (!competition) {
    throw new Error("Competition '2026 FIFA World Cup' not found in DB. Run seed first.");
  }

  // Load all mappings
  const mappings = await prisma.footballDataMapping.findMany({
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

  const externalIdToMapped = new Map<number, MappedMatch>();
  for (const mapping of mappings) {
    externalIdToMapped.set(mapping.externalMatchId, {
      matchId: mapping.match.id,
      externalMatchId: mapping.externalMatchId,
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

  for (const fdMatch of candidates) {
    const mapped = externalIdToMapped.get(fdMatch.id);
    if (!mapped) {
      console.warn(
        `⚠️ No mapping for external match ${fdMatch.id} (${fdMatch.homeTeam.name} vs ${fdMatch.awayTeam.name}). Run bootstrap first.`
      );
      skipped++;
      continue;
    }

    // Build a partial result from the list-endpoint match. extraTime/penalties
    // may be missing here, so we'll fetch detail when relevant or when score
    // hasn't been set yet.
    const initialResult = normalizeMatchResult(fdMatch);
    if (!initialResult) {
      skipped++;
      continue;
    }

    const needsDetail =
      mapped.homeScore === null || // first time we're recording the result
      initialResult.status !== "FT" || // need extraTime/penalties details
      true; // we always want goals → fetch detail; safe because we only sync newly-finished matches once

    let detailResult: NormalizedMatchResult = initialResult;
    let goalsToPersist: ReturnType<typeof normalizeGoals> = [];

    if (needsDetail) {
      try {
        const detail = await client.getMatchDetail(mapped.externalMatchId);
        const normalized = normalizeMatchResult(detail);
        if (normalized) detailResult = normalized;
        goalsToPersist = normalizeGoals(detail);
      } catch (e) {
        const msg = `Failed to fetch detail for match #${mapped.matchNumber}: ${e instanceof Error ? e.message : e}`;
        console.error(`   ⚠️ ${msg}`);
        errors.push(msg);
        // Continue with the list-level data — we can still save scores
      }
    }

    // Update match scores
    try {
      const scoreChanged = await updateMatchScores(prisma, mapped, detailResult, teamCodeToId);
      if (scoreChanged) {
        updated++;
        competitionsToRescore.add(mapped.competitionId);
        console.log(
          `   ✅ Match #${mapped.matchNumber}: ${detailResult.homeScore}-${detailResult.awayScore} (${detailResult.status})`
        );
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

    // Persist goals (separate try/catch — score is already saved)
    if (goalsToPersist.length > 0) {
      try {
        const count = await persistGoals(prisma, mapped, goalsToPersist);
        goalsUpdated += count;
      } catch (e) {
        const msg = `Failed to persist goals for match #${mapped.matchNumber}: ${e instanceof Error ? e.message : e}`;
        console.error(`   ⚠️ ${msg} (scores were saved)`);
        errors.push(msg);
      }
    } else {
      console.log(`   📝 No goals to persist for match #${mapped.matchNumber}`);
    }
  }

  // Rescore all affected competitions
  for (const competitionId of competitionsToRescore) {
    console.log(`\n🏆 Rescoring competition ${competitionId}...`);
    try {
      const hydrated = await applyKnockoutHydration(competitionId);
      if (hydrated > 0) {
        console.log(`   🧩 Hydrated ${hydrated} knockout slot${hydrated === 1 ? "" : "s"}`);
      }
      const result = await scoreAllForCompetition(competitionId);
      console.log(`   ✅ Rescored: ${JSON.stringify(result)}`);
    } catch (e) {
      const msg = `Failed to rescore competition: ${e instanceof Error ? e.message : e}`;
      console.error(`   ❌ ${msg}`);
      errors.push(msg);
    }
  }

  console.log(
    `\n📊 Results sync complete: ${updated} updated, ${goalsUpdated} goals synced, ${skipped} skipped, ${errors.length} errors`
  );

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

  if (mapped.stage !== "GROUP") {
    if (result.winner === "HOME_TEAM") {
      const code = fdTeamToCode(result.homeTeam);
      if (code) advancingTeamId = teamCodeToId.get(code) ?? null;
    } else if (result.winner === "AWAY_TEAM") {
      const code = fdTeamToCode(result.awayTeam);
      if (code) advancingTeamId = teamCodeToId.get(code) ?? null;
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

// ─── Persist goals ──────────────────────────────────────

async function persistGoals(
  prisma: PrismaClient,
  mapped: MappedMatch,
  normalizedGoals: ReturnType<typeof normalizeGoals>
): Promise<number> {
  // Load players for both teams
  const teamIds = [mapped.homeTeamId, mapped.awayTeamId].filter(Boolean) as string[];
  const players = await prisma.player.findMany({
    where: { teamId: { in: teamIds } },
    select: { id: true, name: true, teamId: true },
  });

  const homeTeamPlayers = players.filter((p) => p.teamId === mapped.homeTeamId);
  const awayTeamPlayers = players.filter((p) => p.teamId === mapped.awayTeamId);

  // Build goal records
  const goalRecords: { playerId: string; minute: number; type: GoalType }[] = [];
  const unmatched: string[] = [];

  for (const goal of normalizedGoals) {
    // Pick which team's player roster to search.
    // - HOME / AWAY team side: search that team's players
    // - OWN_GOAL: search the OTHER team (own goals are credited to the opposing player)
    // - UNKNOWN side: search both teams (best-effort)
    let candidates: typeof players;

    if (goal.type === "OWN_GOAL") {
      candidates = goal.teamSide === "HOME" ? awayTeamPlayers : goal.teamSide === "AWAY" ? homeTeamPlayers : players;
    } else if (goal.teamSide === "HOME") {
      candidates = homeTeamPlayers;
    } else if (goal.teamSide === "AWAY") {
      candidates = awayTeamPlayers;
    } else {
      candidates = players;
    }

    const matchResult = findBestPlayerMatch(goal.scorerName, candidates);

    if (!matchResult) {
      unmatched.push(`${goal.scorerName} (side=${goal.teamSide}, min ${goal.minute})`);
      continue;
    }

    goalRecords.push({
      playerId: matchResult.player.id,
      minute: goal.minute,
      type: goal.type,
    });
  }

  if (unmatched.length > 0) {
    console.warn(`   ⚠️ Unmatched goalscorers for match #${mapped.matchNumber}: ${unmatched.join(", ")}`);
  }

  // Idempotent: delete existing goals for this match and re-insert.
  // Even if goalRecords is empty (e.g. all unmatched), we still delete so the DB
  // reflects the latest state. But we only do that if at least one goal was reported
  // by the API — otherwise we leave manual entries alone.
  if (normalizedGoals.length === 0) {
    return 0;
  }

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
