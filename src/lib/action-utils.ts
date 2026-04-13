import { prisma } from "@/lib/prisma";

export function isCompetitionLocked(competition: { predictionsLockedAt: Date | null } | null): boolean {
  if (!competition?.predictionsLockedAt) return false;
  return new Date(competition.predictionsLockedAt) <= new Date();
}

export async function assertNotLocked(competitionId: string): Promise<void> {
  const competition = await prisma.competition.findUnique({
    where: { id: competitionId },
    select: { predictionsLockedAt: true },
  });

  if (!competition) {
    throw new Error("COMPETITION_NOT_FOUND");
  }

  if (isCompetitionLocked(competition)) {
    throw new Error("PREDICTIONS_LOCKED");
  }
}

export function handleActionError(e: unknown): string {
  if (e instanceof Error) {
    if (e.message === "Forbidden") {
      return "FORBIDDEN";
    }
    if (e.message === "Unauthorized") {
      return "UNAUTHORIZED";
    }
  }
  return "UNKNOWN_ERROR";
}
