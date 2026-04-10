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

export { adaptAndComputeStandings };

export async function scoreGroupPositionPredictions(
  competitionId: string,
  rules: ScoringRuleMap
): Promise<number> {
  const positionRuleKeys = ["GROUP_POSITION_FIRST", "GROUP_POSITION_SECOND", "GROUP_POSITION_THIRD", "GROUP_POSITION_FOURTH"];

  const matches = await prisma.match.findMany({
    where: { competitionId, stage: "GROUP", homeScore: { not: null } },
    select: { group: true, homeTeamId: true, awayTeamId: true, homeScore: true, awayScore: true },
  });

  const standings = adaptAndComputeStandings(matches);
  const orderedTeamIds = new Map<string, string[]>();
  for (const [group, stats] of standings.entries()) {
    orderedTeamIds.set(group, stats.map((s) => s.teamId));
  }

  const predictions = await prisma.groupPositionPrediction.findMany({
    where: { cupPrediction: { competitionId } },
  });

  const updates: { id: string; pointsEarned: number }[] = [];

  for (const pred of predictions) {
    const groupStandings = orderedTeamIds.get(pred.group);
    if (!groupStandings || groupStandings.length < 4) continue;

    let points = 0;
    const teamIds = [pred.firstPlaceTeamId, pred.secondPlaceTeamId, pred.thirdPlaceTeamId, pred.fourthPlaceTeamId];

    for (let i = 0; i < 4; i++) {
      if (teamIds[i] === groupStandings[i]) {
        points += rules.get(positionRuleKeys[i]) ?? 0;
      }
    }

    if (points !== pred.pointsEarned) {
      updates.push({ id: pred.id, pointsEarned: points });
    }
  }

  if (updates.length > 0) {
    await prisma.$transaction(
      updates.map((u) =>
        prisma.groupPositionPrediction.update({
          where: { id: u.id },
          data: { pointsEarned: u.pointsEarned },
        })
      )
    );
  }

  return updates.length;
}
