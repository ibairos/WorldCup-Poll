export function isCompetitionLocked(competition: { predictionsLockedAt: Date | null } | null): boolean {
  if (!competition?.predictionsLockedAt) return false;
  return new Date(competition.predictionsLockedAt) <= new Date();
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
