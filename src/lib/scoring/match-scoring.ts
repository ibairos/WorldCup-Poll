import { prisma } from "@/lib/prisma";
import type { MatchStage } from "@prisma/client";

type ScoringRuleMap = Map<string, number>;

function computeMatchPredictionPoints(
  predictedHome: number,
  predictedAway: number,
  actualHome: number,
  actualAway: number,
  stage: MatchStage,
  rules: ScoringRuleMap
): number {
  let points = 0;

  const predictedSign = Math.sign(predictedHome - predictedAway);
  const actualSign = Math.sign(actualHome - actualAway);
  const correctOutcome = predictedSign === actualSign;

  if (correctOutcome) {
    points += rules.get(`${stage}_CORRECT_OUTCOME`) ?? 0;

    const predictedGD = predictedHome - predictedAway;
    const actualGD = actualHome - actualAway;
    if (predictedGD === actualGD) {
      points += rules.get(`${stage}_CORRECT_GOAL_DIFFERENCE`) ?? 0;
    }
  }

  if (predictedHome === actualHome && predictedAway === actualAway) {
    points += rules.get(`${stage}_EXACT_SCORE`) ?? 0;
  }

  return points;
}

export async function scoreAllMatchPredictions(
  competitionId: string,
  rules: ScoringRuleMap
): Promise<number> {
  const completedMatches = await prisma.match.findMany({
    where: { competitionId, homeScore: { not: null } },
    select: { id: true, homeScore: true, awayScore: true, stage: true },
  });

  const matchMap = new Map(completedMatches.map((m) => [m.id, m]));

  const predictions = await prisma.matchPrediction.findMany({
    where: { matchId: { in: completedMatches.map((m) => m.id) } },
  });

  const updates: { id: string; pointsEarned: number }[] = [];

  for (const pred of predictions) {
    const match = matchMap.get(pred.matchId);
    if (!match || match.homeScore === null || match.awayScore === null) continue;

    const points = computeMatchPredictionPoints(
      pred.predictedHomeScore,
      pred.predictedAwayScore,
      match.homeScore,
      match.awayScore,
      match.stage,
      rules
    );

    if (points !== pred.pointsEarned) {
      updates.push({ id: pred.id, pointsEarned: points });
    }
  }

  if (updates.length > 0) {
    await prisma.$transaction(
      updates.map((u) =>
        prisma.matchPrediction.update({
          where: { id: u.id },
          data: { pointsEarned: u.pointsEarned },
        })
      )
    );
  }

  return updates.length;
}
