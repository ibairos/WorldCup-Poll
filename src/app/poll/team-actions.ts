"use server";

import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-utils";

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
