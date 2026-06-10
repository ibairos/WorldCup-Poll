import { prisma } from "@/lib/prisma";
import type { MatchStage } from "@prisma/client";

type ScoringRuleMap = Map<string, number>;

export interface MatchPredictionScoringInput {
  predictedHomeScore: number;
  predictedAwayScore: number;
  predictedHomeTeamId: string | null;
  predictedAwayTeamId: string | null;
  actualHomeScore: number;
  actualAwayScore: number;
  actualHomeTeamId: string | null;
  actualAwayTeamId: string | null;
  stage: MatchStage;
}

export function computeMatchPredictionPoints(
  input: MatchPredictionScoringInput,
  rules: ScoringRuleMap
): number {
  const {
    predictedHomeScore,
    predictedAwayScore,
    predictedHomeTeamId,
    predictedAwayTeamId,
    actualHomeScore,
    actualAwayScore,
    actualHomeTeamId,
    actualAwayTeamId,
    stage,
  } = input;

  if (stage !== "GROUP") {
    const teamsMatch =
      predictedHomeTeamId !== null &&
      predictedAwayTeamId !== null &&
      predictedHomeTeamId === actualHomeTeamId &&
      predictedAwayTeamId === actualAwayTeamId;

    if (!teamsMatch) {
      return 0;
    }
  }

  let points = 0;

  const predictedSign = Math.sign(predictedHomeScore - predictedAwayScore);
  const actualSign = Math.sign(actualHomeScore - actualAwayScore);
  const correctOutcome = predictedSign === actualSign;

  if (correctOutcome) {
    points += rules.get(`${stage}_CORRECT_OUTCOME`) ?? 0;
  }

  if (predictedHomeScore === actualHomeScore && predictedAwayScore === actualAwayScore) {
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
    select: { id: true, homeScore: true, awayScore: true, stage: true, homeTeamId: true, awayTeamId: true },
    orderBy: { matchNumber: "asc" },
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
      {
        predictedHomeScore: pred.predictedHomeScore,
        predictedAwayScore: pred.predictedAwayScore,
        predictedHomeTeamId: pred.predictedHomeTeamId,
        predictedAwayTeamId: pred.predictedAwayTeamId,
        actualHomeScore: match.homeScore,
        actualAwayScore: match.awayScore,
        actualHomeTeamId: match.homeTeamId,
        actualAwayTeamId: match.awayTeamId,
        stage: match.stage,
      },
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
