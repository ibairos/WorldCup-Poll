import { prisma } from "@/lib/prisma";
import { computeGroupStandingsFromScores, type MatchScore, type TeamGroupStats } from "@/lib/prediction-utils";

type ScoringRuleMap = Map<string, number>;

export interface GroupPositionPredictionRow {
  id: string;
  group: string;
  firstPlaceTeamId: string;
  secondPlaceTeamId: string;
  thirdPlaceTeamId: string;
  fourthPlaceTeamId: string;
  pointsEarned: number;
}

function adaptAndComputeStandings(
  matches: { group: string | null; homeTeamId: string | null; awayTeamId: string | null; homeScore: number | null; awayScore: number | null }[],
  teamCodeById: Map<string, string>,
): Map<string, TeamGroupStats[]> {
  const scores: MatchScore[] = [];
  for (const m of matches) {
    if (!m.group || !m.homeTeamId || !m.awayTeamId || m.homeScore === null || m.awayScore === null) continue;
    scores.push({
      matchId: "",
      homeTeamId: m.homeTeamId,
      awayTeamId: m.awayTeamId,
      homeScore: m.homeScore,
      awayScore: m.awayScore,
      group: m.group,
    });
  }
  return computeGroupStandingsFromScores(scores, teamCodeById);
}

/**
 * Pure function: given the actual group standings, the set of fully-completed
 * groups, the existing group-position predictions, and the points-per-correct
 * rule value, return the list of prediction rows whose `pointsEarned` should
 * be updated.
 *
 * Returns a diff (only rows whose points have actually changed) so the caller
 * can decide how to persist the change.
 */
function tuplesEqual(a: TeamGroupStats, b: TeamGroupStats): boolean {
  return (
    a.points === b.points &&
    a.goalDifference === b.goalDifference &&
    a.goalsScored === b.goalsScored &&
    a.goalsAgainst === b.goalsAgainst
  );
}

export function evaluateGroupPositionUpdates(
  actualStandings: Map<string, TeamGroupStats[]>,
  completedGroups: Set<string>,
  predictions: GroupPositionPredictionRow[],
  pointsPerCorrect: number,
): { id: string; pointsEarned: number }[] {
  if (pointsPerCorrect === 0) return [];
  if (completedGroups.size === 0) return [];

  // Per Phase 4: scoring is tie-tolerant. Build a teamId → stats map per
  // completed group; a prediction at position i is credited if the predicted
  // team's (points, GD, GF, GA) tuple equals the actual position-i team's
  // tuple. This means any team genuinely indistinguishable on stats from the
  // team in position `i` is credited, so the user isn't penalised when our
  // tiebreaker chain happens to flip two truly-tied teams.
  const statsByTeam = new Map<string, Map<string, TeamGroupStats>>();
  for (const group of completedGroups) {
    const standings = actualStandings.get(group);
    if (!standings || standings.length < 4) continue;
    const teamMap = new Map<string, TeamGroupStats>();
    for (const s of standings) teamMap.set(s.teamId, s);
    statsByTeam.set(group, teamMap);
  }

  const updates: { id: string; pointsEarned: number }[] = [];

  for (const pred of predictions) {
    const teamMap = statsByTeam.get(pred.group);
    const standings = actualStandings.get(pred.group);
    if (!teamMap || !standings || standings.length < 4) continue;

    const predTeamIds = [
      pred.firstPlaceTeamId,
      pred.secondPlaceTeamId,
      pred.thirdPlaceTeamId,
      pred.fourthPlaceTeamId,
    ];

    let correctCount = 0;
    for (let i = 0; i < 4; i++) {
      const predStats = teamMap.get(predTeamIds[i]);
      if (predStats && tuplesEqual(predStats, standings[i])) correctCount++;
    }

    const newPoints = correctCount * pointsPerCorrect;
    if (newPoints !== pred.pointsEarned) {
      updates.push({ id: pred.id, pointsEarned: newPoints });
    }
  }

  return updates;
}

export async function scoreGroupPositionPredictions(
  competitionId: string,
  rules: ScoringRuleMap
): Promise<number> {
  const pointsPerCorrect = rules.get("GROUP_POSITION_CORRECT") ?? 0;
  if (pointsPerCorrect === 0) return 0;

  const groupMatches = await prisma.match.findMany({
    where: { competitionId, stage: "GROUP" },
    select: { group: true, homeTeamId: true, awayTeamId: true, homeScore: true, awayScore: true },
    orderBy: { matchNumber: "asc" },
  });

  const teams = await prisma.team.findMany({
    select: { id: true, code: true },
  });
  const teamCodeById = new Map(teams.map((t) => [t.id, t.code]));

  const actualStandings = adaptAndComputeStandings(groupMatches, teamCodeById);

  const completedGroups = new Set<string>();
  const groupMatchCounts = new Map<string, { total: number; completed: number }>();

  for (const m of groupMatches) {
    if (!m.group) continue;
    const entry = groupMatchCounts.get(m.group) ?? { total: 0, completed: 0 };
    entry.total++;
    if (m.homeScore !== null && m.awayScore !== null) entry.completed++;
    groupMatchCounts.set(m.group, entry);
  }

  for (const [group, counts] of groupMatchCounts) {
    if (counts.total === counts.completed && counts.total > 0) {
      completedGroups.add(group);
    }
  }

  if (completedGroups.size === 0) return 0;

  const predictions = await prisma.groupPositionPrediction.findMany({
    where: {
      cupPrediction: { competitionId },
      group: { in: Array.from(completedGroups) },
    },
    select: {
      id: true,
      group: true,
      firstPlaceTeamId: true,
      secondPlaceTeamId: true,
      thirdPlaceTeamId: true,
      fourthPlaceTeamId: true,
      pointsEarned: true,
    },
  });

  const updates = evaluateGroupPositionUpdates(actualStandings, completedGroups, predictions, pointsPerCorrect);

  for (const u of updates) {
    await prisma.groupPositionPrediction.update({
      where: { id: u.id },
      data: { pointsEarned: u.pointsEarned },
    });
  }

  return updates.length;
}

export { adaptAndComputeStandings };
