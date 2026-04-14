import { prisma } from "@/lib/prisma";
import { scoreAllMatchPredictions } from "./match-scoring";
import { scoreGroupPositionPredictions } from "./group-scoring";
import { scoreAdvancementPredictions } from "./advancement-scoring";
import { scoreTournamentPredictions } from "./tournament-scoring";

export { scoreAllMatchPredictions } from "./match-scoring";
export { scoreGroupPositionPredictions } from "./group-scoring";
export { scoreAdvancementPredictions } from "./advancement-scoring";
export { scoreTournamentPredictions } from "./tournament-scoring";

type ScoringRuleMap = Map<string, number>;

export async function loadScoringRules(competitionId: string): Promise<ScoringRuleMap> {
  const rules = await prisma.scoringRule.findMany({ where: { competitionId } });
  const map: ScoringRuleMap = new Map();
  for (const rule of rules) {
    map.set(rule.name, rule.points);
  }
  return map;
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

  const updates: { id: string; totalPoints: number }[] = [];

  for (const cp of cupPredictions) {
    const matchPoints = cp.matchPredictions.reduce((sum, p) => sum + p.pointsEarned, 0);
    const groupPoints = cp.groupPositionPredictions.reduce((sum, p) => sum + p.pointsEarned, 0);
    const advancementPoints = cp.advancementPredictions.reduce((sum, p) => sum + p.pointsEarned, 0);
    const tournamentPoints = cp.tournamentPredictions.reduce((sum, p) => sum + p.pointsEarned, 0);
    const newTotal = matchPoints + groupPoints + advancementPoints + tournamentPoints;

    if (newTotal !== cp.totalPoints) {
      updates.push({ id: cp.id, totalPoints: newTotal });
    }
  }

  if (updates.length > 0) {
    await prisma.$transaction(
      updates.map((u) =>
        prisma.cupPrediction.update({
          where: { id: u.id },
          data: { totalPoints: u.totalPoints },
        })
      )
    );
  }

  return updates.length;
}

export async function scoreAllForCompetition(competitionId: string): Promise<{
  matchPredictionsUpdated: number;
  groupPositionUpdated: number;
  advancementUpdated: number;
  tournamentUpdated: number;
  totalsUpdated: number;
}> {
  const rules = await loadScoringRules(competitionId);

  const matchPredictionsUpdated = await scoreAllMatchPredictions(competitionId, rules);
  const groupPositionUpdated = await scoreGroupPositionPredictions(competitionId, rules);
  const advancementUpdated = await scoreAdvancementPredictions(competitionId, rules);
  const tournamentUpdated = await scoreTournamentPredictions(competitionId, rules);
  const totalsUpdated = await recalculateCupPredictionTotals(competitionId);

  return { matchPredictionsUpdated, groupPositionUpdated, advancementUpdated, tournamentUpdated, totalsUpdated };
}
