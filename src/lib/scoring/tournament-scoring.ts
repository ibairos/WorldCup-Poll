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
    let runnerUpTeamId: string | null = null;
    if (finalMatch.homeScore > finalMatch.awayScore) {
      championTeamId = finalMatch.homeTeamId;
      runnerUpTeamId = finalMatch.awayTeamId;
    } else if (finalMatch.awayScore > finalMatch.homeScore) {
      championTeamId = finalMatch.awayTeamId;
      runnerUpTeamId = finalMatch.homeTeamId;
    } else if (finalMatch.homePenaltyScore !== null && finalMatch.awayPenaltyScore !== null) {
      championTeamId = finalMatch.homePenaltyScore > finalMatch.awayPenaltyScore
        ? finalMatch.homeTeamId
        : finalMatch.awayTeamId;
      runnerUpTeamId = finalMatch.homePenaltyScore > finalMatch.awayPenaltyScore
        ? finalMatch.awayTeamId
        : finalMatch.homeTeamId;
    }
    if (championTeamId) {
      results.set("CHAMPION", { teamIds: [championTeamId], playerIds: [] });
    }
    if (runnerUpTeamId) {
      results.set("RUNNER_UP", { teamIds: [runnerUpTeamId], playerIds: [] });
    }
  }

  const thirdPlaceMatch = await prisma.match.findFirst({
    where: { competitionId, stage: "THIRD_PLACE", homeScore: { not: null } },
    select: { homeTeamId: true, awayTeamId: true, homeScore: true, awayScore: true, homePenaltyScore: true, awayPenaltyScore: true },
  });

  if (thirdPlaceMatch && thirdPlaceMatch.homeTeamId && thirdPlaceMatch.awayTeamId && thirdPlaceMatch.homeScore !== null && thirdPlaceMatch.awayScore !== null) {
    let thirdPlaceTeamId: string | null = null;
    if (thirdPlaceMatch.homeScore > thirdPlaceMatch.awayScore) {
      thirdPlaceTeamId = thirdPlaceMatch.homeTeamId;
    } else if (thirdPlaceMatch.awayScore > thirdPlaceMatch.homeScore) {
      thirdPlaceTeamId = thirdPlaceMatch.awayTeamId;
    } else if (thirdPlaceMatch.homePenaltyScore !== null && thirdPlaceMatch.awayPenaltyScore !== null) {
      thirdPlaceTeamId = thirdPlaceMatch.homePenaltyScore > thirdPlaceMatch.awayPenaltyScore
        ? thirdPlaceMatch.homeTeamId
        : thirdPlaceMatch.awayTeamId;
    }
    if (thirdPlaceTeamId) {
      results.set("THIRD_PLACE", { teamIds: [thirdPlaceTeamId], playerIds: [] });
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

    const isTeamPrediction = pred.type === "CHAMPION" || pred.type === "RUNNER_UP" || pred.type === "THIRD_PLACE";
    if (isTeamPrediction) {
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
