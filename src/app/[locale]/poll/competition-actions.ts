"use server";

import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-utils";

export async function getCompetitionAction() {
  await requireAuth();

  // NOTE: Currently assumes a single competition exists.
  // If multiple competitions are added in the future, this should accept a
  // competitionId parameter or use an ordering strategy (e.g., closest startDate).
  const competition = await prisma.competition.findFirst({
    select: {
      id: true,
      name: true,
      startDate: true,
      endDate: true,
      predictionsLockedAt: true,
      knockoutReentryOpenAt: true,
    },
  });

  return competition;
}
