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
    throw new Error("Competition not found.");
  }

  if (isCompetitionLocked(competition)) {
    throw new Error("Predictions are locked for this competition.");
  }
}

export function handleActionError(e: unknown): string {
  if (e instanceof Error) {
    if (e.message === "Forbidden") {
      return "You do not have permission to perform this action.";
    }
    if (e.message === "Unauthorized") {
      return "You must be signed in.";
    }
  }
  return "Something went wrong.";
}
