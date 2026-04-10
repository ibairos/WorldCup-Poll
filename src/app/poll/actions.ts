"use server";

import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-utils";

export async function getCompetitionAction() {
  await requireAuth();

  const competition = await prisma.competition.findFirst({
    select: {
      id: true,
      name: true,
      startDate: true,
      endDate: true,
      predictionsLockedAt: true,
    },
  });

  return competition;
}

export async function getMyLeaguesAction() {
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
        select: { id: true, competitionId: true },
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

export async function getLeagueDetailAction(leagueId: string) {
  const user = await requireAuth();

  const membership = await prisma.leagueMembership.findUnique({
    where: { userId_leagueId: { userId: user.id, leagueId } },
  });

  if (!membership) {
    return { error: "You are not a member of this league.", data: null };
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
    return { error: "League not found.", data: null };
  }

  return { error: null, data: league };
}

export async function getMatchesAction(competitionId?: string) {
  await requireAuth();

  const whereClause = competitionId ? { competitionId } : {};

  const matches = await prisma.match.findMany({
    where: whereClause,
    include: {
      homeTeam: { select: { id: true, name: true, code: true, group: true } },
      awayTeam: { select: { id: true, name: true, code: true, group: true } },
    },
    orderBy: { matchNumber: "asc" },
  });

  return matches;
}

export async function getTeamsAction() {
  await requireAuth();

  const teams = await prisma.team.findMany({
    select: {
      id: true,
      name: true,
      code: true,
      group: true,
    },
    orderBy: [{ group: "asc" }, { name: "asc" }],
  });

  return teams;
}

export async function getPlayersAction(teamId?: string) {
  await requireAuth();

  const whereClause = teamId ? { teamId } : {};

  const players = await prisma.player.findMany({
    where: whereClause,
    select: {
      id: true,
      name: true,
      position: true,
      number: true,
      teamId: true,
      team: { select: { name: true, code: true } },
    },
    orderBy: [{ team: { name: "asc" } }, { name: "asc" }],
  });

  return players;
}

export async function getTodayMatchesAction() {
  await requireAuth();

  const today = new Date();
  const startOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const endOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);

  const matches = await prisma.match.findMany({
    where: {
      datetime: {
        gte: startOfDay,
        lt: endOfDay,
      },
    },
    include: {
      homeTeam: { select: { id: true, name: true, code: true } },
      awayTeam: { select: { id: true, name: true, code: true } },
    },
    orderBy: { datetime: "asc" },
  });

  return matches;
}
