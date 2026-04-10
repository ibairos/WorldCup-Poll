import { prisma } from "@/lib/prisma";
import type { MatchStage } from "@prisma/client";

type ScoringRuleMap = Map<string, number>;

async function loadScoringRules(competitionId: string): Promise<ScoringRuleMap> {
  const rules = await prisma.scoringRule.findMany({ where: { competitionId } });
  const map: ScoringRuleMap = new Map();
  for (const rule of rules) {
    map.set(rule.name, rule.points);
  }
  return map;
}

function getMatchRulePrefix(stage: MatchStage): string {
  return stage;
}

function computeMatchPredictionPoints(
  predictedHome: number,
  predictedAway: number,
  actualHome: number,
  actualAway: number,
  stage: MatchStage,
  rules: ScoringRuleMap
): number {
  const prefix = getMatchRulePrefix(stage);
  let points = 0;

  const predictedSign = Math.sign(predictedHome - predictedAway);
  const actualSign = Math.sign(actualHome - actualAway);
  const correctOutcome = predictedSign === actualSign;

  if (correctOutcome) {
    points += rules.get(`${prefix}_CORRECT_OUTCOME`) ?? 0;

    const predictedGD = predictedHome - predictedAway;
    const actualGD = actualHome - actualAway;
    if (predictedGD === actualGD) {
      points += rules.get(`${prefix}_CORRECT_GOAL_DIFFERENCE`) ?? 0;
    }
  }

  if (predictedHome === actualHome && predictedAway === actualAway) {
    points += rules.get(`${prefix}_EXACT_SCORE`) ?? 0;
  }

  return points;
}

export async function scoreMatchPredictions(matchId: string): Promise<number> {
  const match = await prisma.match.findUnique({
    where: { id: matchId },
    select: { homeScore: true, awayScore: true, stage: true, competitionId: true },
  });

  if (!match || match.homeScore === null || match.awayScore === null) {
    return 0;
  }

  const rules = await loadScoringRules(match.competitionId);

  const predictions = await prisma.matchPrediction.findMany({
    where: { matchId },
  });

  let totalUpdated = 0;

  for (const pred of predictions) {
    const points = computeMatchPredictionPoints(
      pred.predictedHomeScore,
      pred.predictedAwayScore,
      match.homeScore,
      match.awayScore,
      match.stage,
      rules
    );

    if (points !== pred.pointsEarned) {
      await prisma.matchPrediction.update({
        where: { id: pred.id },
        data: { pointsEarned: points },
      });
      totalUpdated++;
    }
  }

  return totalUpdated;
}

export async function recalculateCupPredictionTotals(competitionId: string): Promise<number> {
  const cupPredictions = await prisma.cupPrediction.findMany({
    where: { competitionId },
    include: {
      matchPredictions: { select: { pointsEarned: true } },
      groupPositionPredictions: { select: { pointsEarned: true } },
      advancementPredictions: { select: { pointsEarned: true } },
      tournamentPredictions: { select: { pointsEarned: true } },
    },
  });

  let totalUpdated = 0;

  for (const cp of cupPredictions) {
    const matchPoints = cp.matchPredictions.reduce((sum, p) => sum + p.pointsEarned, 0);
    const groupPoints = cp.groupPositionPredictions.reduce((sum, p) => sum + p.pointsEarned, 0);
    const advancementPoints = cp.advancementPredictions.reduce((sum, p) => sum + p.pointsEarned, 0);
    const tournamentPoints = cp.tournamentPredictions.reduce((sum, p) => sum + p.pointsEarned, 0);
    const newTotal = matchPoints + groupPoints + advancementPoints + tournamentPoints;

    if (newTotal !== cp.totalPoints) {
      await prisma.cupPrediction.update({
        where: { id: cp.id },
        data: { totalPoints: newTotal },
      });
      totalUpdated++;
    }
  }

  return totalUpdated;
}

export async function scoreGroupPositionPredictions(competitionId: string): Promise<number> {
  const rules = await loadScoringRules(competitionId);
  const positionRuleKeys = ["GROUP_POSITION_FIRST", "GROUP_POSITION_SECOND", "GROUP_POSITION_THIRD", "GROUP_POSITION_FOURTH"];

  const matches = await prisma.match.findMany({
    where: { competitionId, stage: "GROUP", homeScore: { not: null } },
    select: { group: true, homeTeamId: true, awayTeamId: true, homeScore: true, awayScore: true },
  });

  const { orderedTeamIds } = computeGroupStandings(matches);

  const predictions = await prisma.groupPositionPrediction.findMany({
    where: { cupPrediction: { competitionId } },
  });

  let totalUpdated = 0;

  for (const pred of predictions) {
    const standings = orderedTeamIds.get(pred.group);
    if (!standings || standings.length < 4) continue;

    let points = 0;
    const teamIds = [pred.firstPlaceTeamId, pred.secondPlaceTeamId, pred.thirdPlaceTeamId, pred.fourthPlaceTeamId];

    for (let i = 0; i < 4; i++) {
      if (teamIds[i] === standings[i]) {
        points += rules.get(positionRuleKeys[i]) ?? 0;
      }
    }

    if (points !== pred.pointsEarned) {
      await prisma.groupPositionPrediction.update({
        where: { id: pred.id },
        data: { pointsEarned: points },
      });
      totalUpdated++;
    }
  }

  return totalUpdated;
}

interface TeamGroupStats {
  teamId: string;
  points: number;
  goalDifference: number;
  goalsScored: number;
}

interface GroupStandingsResult {
  orderedTeamIds: Map<string, string[]>;
  statsByGroup: Map<string, TeamGroupStats[]>;
}

function sortByStandingCriteria(a: TeamGroupStats, b: TeamGroupStats): number {
  if (b.points !== a.points) return b.points - a.points;
  if (b.goalDifference !== a.goalDifference) return b.goalDifference - a.goalDifference;
  return b.goalsScored - a.goalsScored;
}

function computeGroupStandings(
  matches: { group: string | null; homeTeamId: string | null; awayTeamId: string | null; homeScore: number | null; awayScore: number | null }[]
): GroupStandingsResult {
  const groupStats = new Map<string, Map<string, TeamGroupStats>>();

  for (const m of matches) {
    if (!m.group || !m.homeTeamId || !m.awayTeamId || m.homeScore === null || m.awayScore === null) continue;

    if (!groupStats.has(m.group)) groupStats.set(m.group, new Map());
    const stats = groupStats.get(m.group)!;

    for (const teamId of [m.homeTeamId, m.awayTeamId]) {
      if (!stats.has(teamId)) {
        stats.set(teamId, { teamId, points: 0, goalDifference: 0, goalsScored: 0 });
      }
    }

    const home = stats.get(m.homeTeamId)!;
    const away = stats.get(m.awayTeamId)!;

    home.goalsScored += m.homeScore;
    home.goalDifference += m.homeScore - m.awayScore;
    away.goalsScored += m.awayScore;
    away.goalDifference += m.awayScore - m.homeScore;

    if (m.homeScore > m.awayScore) {
      home.points += 3;
    } else if (m.homeScore < m.awayScore) {
      away.points += 3;
    } else {
      home.points += 1;
      away.points += 1;
    }
  }

  const orderedTeamIds = new Map<string, string[]>();
  const statsByGroup = new Map<string, TeamGroupStats[]>();

  for (const [group, stats] of groupStats.entries()) {
    const sorted = Array.from(stats.values()).sort(sortByStandingCriteria);
    orderedTeamIds.set(group, sorted.map((s) => s.teamId));
    statsByGroup.set(group, sorted);
  }

  return { orderedTeamIds, statsByGroup };
}

function computeR32Teams(standings: GroupStandingsResult): Set<string> {
  const r32Teams = new Set<string>();

  const thirdPlacedTeams: TeamGroupStats[] = [];

  for (const [, groupStandings] of standings.statsByGroup.entries()) {
    if (groupStandings.length >= 2) {
      r32Teams.add(groupStandings[0].teamId);
      r32Teams.add(groupStandings[1].teamId);
    }
    if (groupStandings.length >= 3) {
      thirdPlacedTeams.push(groupStandings[2]);
    }
  }

  thirdPlacedTeams.sort(sortByStandingCriteria);
  const best8ThirdPlaced = thirdPlacedTeams.slice(0, 8);

  for (const team of best8ThirdPlaced) {
    r32Teams.add(team.teamId);
  }

  return r32Teams;
}

export async function scoreAdvancementPredictions(competitionId: string): Promise<number> {
  const rules = await loadScoringRules(competitionId);

  const completedMatches = await prisma.match.findMany({
    where: { competitionId, homeScore: { not: null }, stage: { not: "GROUP" } },
    select: { stage: true, homeTeamId: true, awayTeamId: true, homeScore: true, awayScore: true, homePenaltyScore: true, awayPenaltyScore: true },
  });

  const advancedTeams = new Map<string, Set<string>>();

  for (const m of completedMatches) {
    if (!m.homeTeamId || !m.awayTeamId) continue;

    const stage = m.stage as string;
    if (!advancedTeams.has(stage)) advancedTeams.set(stage, new Set());
    advancedTeams.get(stage)!.add(m.homeTeamId);
    advancedTeams.get(stage)!.add(m.awayTeamId);
  }

  const groupMatches = await prisma.match.findMany({
    where: { competitionId, stage: "GROUP", homeScore: { not: null } },
    select: { group: true, homeTeamId: true, awayTeamId: true, homeScore: true, awayScore: true },
  });

  const groupStandings = computeGroupStandings(groupMatches);
  const r32Teams = computeR32Teams(groupStandings);

  if (r32Teams.size >= 32) {
    advancedTeams.set("ROUND_OF_32", r32Teams);
  }

  const predictions = await prisma.advancementPrediction.findMany({
    where: { cupPrediction: { competitionId } },
  });

  let totalUpdated = 0;

  for (const pred of predictions) {
    const teams = advancedTeams.get(pred.stage);
    const ruleName = `ADVANCEMENT_${pred.stage}`;
    const rulePoints = rules.get(ruleName) ?? 0;
    const earned = teams && teams.has(pred.teamId) ? rulePoints : 0;

    if (earned !== pred.pointsEarned) {
      await prisma.advancementPrediction.update({
        where: { id: pred.id },
        data: { pointsEarned: earned },
      });
      totalUpdated++;
    }
  }

  return totalUpdated;
}

export async function scoreTournamentPredictions(competitionId: string): Promise<number> {
  const rules = await loadScoringRules(competitionId);

  const tournamentResults = await prisma.tournamentResult.findMany({
    where: { competitionId },
  });

  if (tournamentResults.length === 0) {
    const finalMatch = await prisma.match.findFirst({
      where: { competitionId, stage: "FINAL", homeScore: { not: null } },
      select: { homeTeamId: true, awayTeamId: true, homeScore: true, awayScore: true, homePenaltyScore: true, awayPenaltyScore: true },
    });

    let championTeamId: string | null = null;
    if (finalMatch && finalMatch.homeTeamId && finalMatch.awayTeamId && finalMatch.homeScore !== null && finalMatch.awayScore !== null) {
      if (finalMatch.homeScore > finalMatch.awayScore) {
        championTeamId = finalMatch.homeTeamId;
      } else if (finalMatch.awayScore > finalMatch.homeScore) {
        championTeamId = finalMatch.awayTeamId;
      } else if (finalMatch.homePenaltyScore !== null && finalMatch.awayPenaltyScore !== null) {
        championTeamId = finalMatch.homePenaltyScore > finalMatch.awayPenaltyScore
          ? finalMatch.homeTeamId
          : finalMatch.awayTeamId;
      }
    }

    const goldenBootGoals = await prisma.goal.groupBy({
      by: ["playerId"],
      where: { match: { competitionId }, type: { not: "OWN_GOAL" } },
      _count: { id: true },
      orderBy: { _count: { id: "desc" } },
      take: 1,
    });
    const goldenBootPlayerId = goldenBootGoals.length > 0 ? goldenBootGoals[0].playerId : null;

    const derivedResults = new Map<string, { teamId: string | null; playerId: string | null }>();
    if (championTeamId) {
      derivedResults.set("CHAMPION", { teamId: championTeamId, playerId: null });
    }
    if (goldenBootPlayerId) {
      derivedResults.set("GOLDEN_BOOT", { teamId: null, playerId: goldenBootPlayerId });
    }

    return await scorePredictionsAgainstResults(competitionId, rules, derivedResults);
  }

  const resultMap = new Map<string, { teamId: string | null; playerId: string | null }>();
  for (const result of tournamentResults) {
    resultMap.set(result.type, { teamId: result.teamId, playerId: result.playerId });
  }

  return await scorePredictionsAgainstResults(competitionId, rules, resultMap);
}

async function scorePredictionsAgainstResults(
  competitionId: string,
  rules: ScoringRuleMap,
  results: Map<string, { teamId: string | null; playerId: string | null }>
): Promise<number> {
  const predictions = await prisma.tournamentPrediction.findMany({
    where: { cupPrediction: { competitionId } },
  });

  let totalUpdated = 0;

  for (const pred of predictions) {
    const result = results.get(pred.type);
    if (!result) {
      if (pred.pointsEarned !== 0) {
        await prisma.tournamentPrediction.update({
          where: { id: pred.id },
          data: { pointsEarned: 0 },
        });
        totalUpdated++;
      }
      continue;
    }

    const rulePoints = rules.get(pred.type) ?? 0;
    let earned = 0;

    if (pred.type === "CHAMPION") {
      if (pred.teamId && pred.teamId === result.teamId) {
        earned = rulePoints;
      }
    } else {
      if (pred.playerId && pred.playerId === result.playerId) {
        earned = rulePoints;
      }
    }

    if (earned !== pred.pointsEarned) {
      await prisma.tournamentPrediction.update({
        where: { id: pred.id },
        data: { pointsEarned: earned },
      });
      totalUpdated++;
    }
  }

  return totalUpdated;
}

export async function scoreAllForCompetition(competitionId: string): Promise<{
  matchPredictionsUpdated: number;
  groupPositionUpdated: number;
  advancementUpdated: number;
  tournamentUpdated: number;
  totalsUpdated: number;
}> {
  const completedMatches = await prisma.match.findMany({
    where: { competitionId, homeScore: { not: null } },
    select: { id: true },
  });

  let matchPredictionsUpdated = 0;
  for (const m of completedMatches) {
    matchPredictionsUpdated += await scoreMatchPredictions(m.id);
  }

  const groupPositionUpdated = await scoreGroupPositionPredictions(competitionId);
  const advancementUpdated = await scoreAdvancementPredictions(competitionId);
  const tournamentUpdated = await scoreTournamentPredictions(competitionId);
  const totalsUpdated = await recalculateCupPredictionTotals(competitionId);

  return { matchPredictionsUpdated, groupPositionUpdated, advancementUpdated, tournamentUpdated, totalsUpdated };
}
