import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-utils";

export { getCompetitionAction } from "./competition-actions";
export { getTeamsAction, getPlayersAction } from "./team-actions";
export { getMatchesAction, getTodayMatchesAction } from "./match-actions";

export async function getMyLeaguesAction(competitionId?: string) {
  const user = await requireAuth();

  const memberships = await prisma.leagueMembership.findMany({
    where: { userId: user.id },
    include: {
      league: {
        select: {
          id: true,
          name: true,
          _count: { select: { memberships: true } },
        },
      },
      cupPredictions: {
        where: competitionId ? { competitionId } : undefined,
        select: { id: true, competitionId: true },
        orderBy: { createdAt: "desc" },
        take: 1,
      },
    },
    orderBy: { joinedAt: "asc" },
  });

  return memberships.map((m) => ({
    leagueId: m.league.id,
    leagueName: m.league.name,
    memberCount: m.league._count.memberships,
    role: m.role,
    displayName: m.displayName,
    cupPredictionId: m.cupPredictions[0]?.id ?? null,
  }));
}

export async function getAllLeaguesAction() {
  await requireAuth();

  const leagues = await prisma.league.findMany({
    select: {
      id: true,
      name: true,
      _count: { select: { memberships: true } },
    },
    orderBy: { name: "asc" },
  });

  return leagues.map((l) => ({
    id: l.id,
    name: l.name,
    memberCount: l._count.memberships,
  }));
}

export async function getMembershipWithPredictionsAction(leagueId: string) {
  const user = await requireAuth();

  const membership = await prisma.leagueMembership.findUnique({
    where: { userId_leagueId: { userId: user.id, leagueId } },
    include: {
      cupPredictions: {
        select: { id: true, competitionId: true },
      },
    },
  });

  return membership;
}

export async function getLeagueDetailAction(leagueId: string) {
  const user = await requireAuth();

  const membership = await prisma.leagueMembership.findUnique({
    where: { userId_leagueId: { userId: user.id, leagueId } },
  });

  if (!membership) {
    return { error: "NOT_A_MEMBER", data: null };
  }

  const league = await prisma.league.findUnique({
    where: { id: leagueId },
    include: {
      memberships: {
        select: {
          id: true,
          displayName: true,
          role: true,
          userId: true,
          cupPredictions: {
            select: { id: true, totalPoints: true, competitionId: true },
          },
        },
        orderBy: { joinedAt: "asc" },
      },
    },
  });

  if (!league) {
    return { error: "LEAGUE_NOT_FOUND", data: null };
  }

  return { error: null, data: league, userId: user.id };
}
