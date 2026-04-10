"use server";

import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-utils";
import { handleActionError } from "@/lib/action-utils";

interface LeaderboardEntry {
  cupPredictionId: string;
  displayName: string;
  leagueName: string;
  leagueId: string;
  totalPoints: number;
  rank: number;
}

export async function getLeagueLeaderboardAction(
  leagueId: string,
  competitionId: string
): Promise<{ error: string | null; data: LeaderboardEntry[] }> {
  try {
    const user = await requireAuth();

    const membership = await prisma.leagueMembership.findUnique({
      where: { userId_leagueId: { userId: user.id, leagueId } },
    });

    if (!membership) {
      return { error: "You are not a member of this league.", data: [] };
    }

    const predictions = await prisma.cupPrediction.findMany({
      where: {
        competitionId,
        membership: { leagueId },
      },
      include: {
        membership: {
          select: {
            displayName: true,
            league: { select: { name: true, id: true } },
          },
        },
      },
      orderBy: { totalPoints: "desc" },
    });

    const leaderboard: LeaderboardEntry[] = predictions.map((p, i) => ({
      cupPredictionId: p.id,
      displayName: p.membership.displayName,
      leagueName: p.membership.league.name,
      leagueId: p.membership.league.id,
      totalPoints: p.totalPoints,
      rank: i + 1,
    }));

    return { error: null, data: leaderboard };
  } catch (e) {
    return { error: handleActionError(e), data: [] };
  }
}

export async function getGlobalLeaderboardAction(
  competitionId: string
): Promise<{ error: string | null; data: LeaderboardEntry[] }> {
  try {
    await requireAuth();

    const predictions = await prisma.cupPrediction.findMany({
      where: { competitionId },
      include: {
        membership: {
          select: {
            displayName: true,
            league: { select: { name: true, id: true } },
          },
        },
      },
      orderBy: { totalPoints: "desc" },
    });

    const leaderboard: LeaderboardEntry[] = predictions.map((p, i) => ({
      cupPredictionId: p.id,
      displayName: p.membership.displayName,
      leagueName: p.membership.league.name,
      leagueId: p.membership.league.id,
      totalPoints: p.totalPoints,
      rank: i + 1,
    }));

    return { error: null, data: leaderboard };
  } catch (e) {
    return { error: handleActionError(e), data: [] };
  }
}
