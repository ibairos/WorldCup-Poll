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
