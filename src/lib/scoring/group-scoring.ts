import { prisma } from "@/lib/prisma";
import { computeGroupStandingsFromScores, type MatchScore, type TeamGroupStats } from "@/lib/prediction-utils";

type ScoringRuleMap = Map<string, number>;

function adaptAndComputeStandings(
  matches: { group: string | null; homeTeamId: string | null; awayTeamId: string | null; homeScore: number | null; awayScore: number | null }[]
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
  return computeGroupStandingsFromScores(scores);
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
  });

  const actualStandings = adaptAndComputeStandings(groupMatches);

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

  let updated = 0;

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
      await prisma.groupPositionPrediction.update({
        where: { id: pred.id },
        data: { pointsEarned: newPoints },
      });
      updated++;
    }
  }

  return updated;
}

export { adaptAndComputeStandings };
