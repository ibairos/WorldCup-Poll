import { prisma } from "@/lib/prisma";

type ScoringRuleMap = Map<string, number>;

export async function scoreTournamentPredictions(
  competitionId: string,
  rules: ScoringRuleMap
): Promise<number> {
  const tournamentResults = await prisma.tournamentResult.findMany({
    where: { competitionId },
  });

  if (tournamentResults.length === 0) {
    const derivedResults = await deriveResults(competitionId);
    return await scorePredictionsAgainstResults(competitionId, rules, derivedResults);
  }

  const resultMap = new Map<string, { teamIds: string[]; playerIds: string[] }>();
  for (const result of tournamentResults) {
    resultMap.set(result.type, {
      teamIds: result.teamId ? [result.teamId] : [],
      playerIds: result.playerId ? [result.playerId] : [],
    });
  }

  return await scorePredictionsAgainstResults(competitionId, rules, resultMap);
}

async function deriveResults(competitionId: string): Promise<Map<string, { teamIds: string[]; playerIds: string[] }>> {
  const results = new Map<string, { teamIds: string[]; playerIds: string[] }>();

  const finalMatch = await prisma.match.findFirst({
    where: { competitionId, stage: "FINAL", homeScore: { not: null } },
    select: { homeTeamId: true, awayTeamId: true, homeScore: true, awayScore: true, homePenaltyScore: true, awayPenaltyScore: true },
  });

  if (finalMatch && finalMatch.homeTeamId && finalMatch.awayTeamId && finalMatch.homeScore !== null && finalMatch.awayScore !== null) {
    let championTeamId: string | null = null;
    if (finalMatch.homeScore > finalMatch.awayScore) {
      championTeamId = finalMatch.homeTeamId;
    } else if (finalMatch.awayScore > finalMatch.homeScore) {
      championTeamId = finalMatch.awayTeamId;
    } else if (finalMatch.homePenaltyScore !== null && finalMatch.awayPenaltyScore !== null) {
      championTeamId = finalMatch.homePenaltyScore > finalMatch.awayPenaltyScore
        ? finalMatch.homeTeamId
        : finalMatch.awayTeamId;
    }
    if (championTeamId) {
      results.set("CHAMPION", { teamIds: [championTeamId], playerIds: [] });
    }
  }

  const goldenBootGoals = await prisma.goal.groupBy({
    by: ["playerId"],
    where: { match: { competitionId }, type: { not: "OWN_GOAL" } },
    _count: { id: true },
    orderBy: { _count: { id: "desc" } },
  });

  if (goldenBootGoals.length > 0) {
    const topCount = goldenBootGoals[0]._count.id;
    const topPlayerIds = goldenBootGoals
      .filter((g) => g._count.id === topCount)
      .map((g) => g.playerId);
    results.set("GOLDEN_BOOT", { teamIds: [], playerIds: topPlayerIds });
  }

  return results;
}

async function scorePredictionsAgainstResults(
  competitionId: string,
  rules: ScoringRuleMap,
  results: Map<string, { teamIds: string[]; playerIds: string[] }>
): Promise<number> {
  const predictions = await prisma.tournamentPrediction.findMany({
    where: { cupPrediction: { competitionId } },
  });

  const updates: { id: string; pointsEarned: number }[] = [];

  for (const pred of predictions) {
    const result = results.get(pred.type);
    if (!result) {
      if (pred.pointsEarned !== 0) {
        updates.push({ id: pred.id, pointsEarned: 0 });
      }
      continue;
    }

    const rulePoints = rules.get(pred.type) ?? 0;
    let earned = 0;

    if (pred.type === "CHAMPION") {
      if (pred.teamId && result.teamIds.includes(pred.teamId)) {
        earned = rulePoints;
      }
    } else {
      if (pred.playerId && result.playerIds.includes(pred.playerId)) {
        earned = rulePoints;
      }
    }

    if (earned !== pred.pointsEarned) {
      updates.push({ id: pred.id, pointsEarned: earned });
    }
  }

  if (updates.length > 0) {
    await prisma.$transaction(
      updates.map((u) =>
        prisma.tournamentPrediction.update({
          where: { id: u.id },
          data: { pointsEarned: u.pointsEarned },
        })
      )
    );
  }

  return updates.length;
}
