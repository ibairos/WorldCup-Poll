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
export function evaluateGroupPositionUpdates(
  actualStandings: Map<string, TeamGroupStats[]>,
  completedGroups: Set<string>,
  predictions: GroupPositionPredictionRow[],
  pointsPerCorrect: number,
): { id: string; pointsEarned: number }[] {
  if (pointsPerCorrect === 0) return [];
  if (completedGroups.size === 0) return [];

  const actualPositions = new Map<string, Map<string, number>>();
  for (const group of completedGroups) {
    const standings = actualStandings.get(group);
    if (!standings || standings.length < 4) continue;
    const posMap = new Map<string, number>();
    for (let i = 0; i < standings.length; i++) {
      posMap.set(standings[i].teamId, i);
    }
    actualPositions.set(group, posMap);
  }

  const updates: { id: string; pointsEarned: number }[] = [];

  for (const pred of predictions) {
    const posMap = actualPositions.get(pred.group);
    if (!posMap) continue;

    let correctCount = 0;
    if (posMap.get(pred.firstPlaceTeamId) === 0) correctCount++;
    if (posMap.get(pred.secondPlaceTeamId) === 1) correctCount++;
    if (posMap.get(pred.thirdPlaceTeamId) === 2) correctCount++;
    if (posMap.get(pred.fourthPlaceTeamId) === 3) correctCount++;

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
