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

function assignRanks(entries: LeaderboardEntry[]): LeaderboardEntry[] {
  let currentRank = 1;
  for (let i = 0; i < entries.length; i++) {
    if (i > 0 && entries[i].totalPoints < entries[i - 1].totalPoints) {
      currentRank = i + 1;
    }
    entries[i].rank = currentRank;
  }
  return entries;
}

function deduplicateByUser(
  predictions: {
    id: string;
    totalPoints: number;
    membership: {
      userId: string;
      displayName: string;
      league: { name: string; id: string };
    };
  }[]
): LeaderboardEntry[] {
  const bestByUser = new Map<string, LeaderboardEntry>();

  for (const p of predictions) {
    const userId = p.membership.userId;
    const existing = bestByUser.get(userId);
    if (!existing || p.totalPoints > existing.totalPoints) {
      bestByUser.set(userId, {
        cupPredictionId: p.id,
        displayName: p.membership.displayName,
        leagueName: p.membership.league.name,
        leagueId: p.membership.league.id,
        totalPoints: p.totalPoints,
        rank: 0,
      });
    }
  }

  const entries = Array.from(bestByUser.values());
  entries.sort((a, b) => b.totalPoints - a.totalPoints);
  return assignRanks(entries);
}

export async function getLeaderboardAction(
  competitionId: string,
  leagueId?: string
): Promise<{ error: string | null; data: LeaderboardEntry[] }> {
  try {
    const user = await requireAuth();

    if (leagueId) {
      const membership = await prisma.leagueMembership.findUnique({
        where: { userId_leagueId: { userId: user.id, leagueId } },
      });

      if (!membership) {
        return { error: "You are not a member of this league.", data: [] };
      }
    }

    const predictions = await prisma.cupPrediction.findMany({
      where: {
        competitionId,
        ...(leagueId ? { membership: { leagueId } } : {}),
      },
      include: {
        membership: {
          select: {
            userId: true,
            displayName: true,
            league: { select: { name: true, id: true } },
          },
        },
      },
      orderBy: { totalPoints: "desc" },
    });

    if (leagueId) {
      const entries: LeaderboardEntry[] = predictions.map((p) => ({
        cupPredictionId: p.id,
        displayName: p.membership.displayName,
        leagueName: p.membership.league.name,
        leagueId: p.membership.league.id,
        totalPoints: p.totalPoints,
        rank: 0,
      }));
      return { error: null, data: assignRanks(entries) };
    }

    return { error: null, data: deduplicateByUser(predictions) };
  } catch (e) {
    return { error: handleActionError(e), data: [] };
  }
}
