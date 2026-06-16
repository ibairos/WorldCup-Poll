import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export function isCompetitionLocked(competition: { predictionsLockedAt: Date | null } | null): boolean {
  if (!competition?.predictionsLockedAt) return false;
  return new Date(competition.predictionsLockedAt) <= new Date();
}

/**
 * Whether the knockout-only re-entry window is currently open. When true, users
 * may re-edit their knockout-stage predictions (Round of 32 onward) even though
 * the competition is otherwise locked; group-stage and group-position
 * predictions remain frozen. See the 2026-06 bracket-wiring correction.
 */
export function isKnockoutReentryOpen(
  competition: { knockoutReentryOpenAt: Date | null } | null
): boolean {
  if (!competition?.knockoutReentryOpenAt) return false;
  return new Date(competition.knockoutReentryOpenAt) <= new Date();
}

/**
 * A user may edit predictions when either the competition is not locked, or the
 * knockout-only re-entry window is open (in which case edits are restricted to
 * knockout matches — enforced separately on the submit path).
 */
export function canEditPredictions(
  competition: { predictionsLockedAt: Date | null; knockoutReentryOpenAt: Date | null } | null
): boolean {
  return !isCompetitionLocked(competition) || isKnockoutReentryOpen(competition);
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

/**
 * Guard for the submit path: throws unless edits are allowed. Returns a flag
 * indicating whether we are in knockout-only re-entry mode (locked + window
 * open), so the caller can restrict which rows it persists (knockout only).
 */
export async function assertEditableAndGetMode(
  competitionId: string
): Promise<{ knockoutReentryOnly: boolean }> {
  const competition = await prisma.competition.findUnique({
    where: { id: competitionId },
    select: { predictionsLockedAt: true, knockoutReentryOpenAt: true },
  });

  if (!competition) {
    throw new Error("COMPETITION_NOT_FOUND");
  }

  const locked = isCompetitionLocked(competition);
  const reentry = isKnockoutReentryOpen(competition);

  if (locked && !reentry) {
    throw new Error("PREDICTIONS_LOCKED");
  }

  return { knockoutReentryOnly: locked && reentry };
}

const KNOWN_ERROR_CODES = new Set([
  "FORBIDDEN",
  "UNAUTHORIZED",
  "LEAGUE_NAME_EXISTS",
  "DISPLAY_NAME_TAKEN",
  "ALREADY_MEMBER",
  "NOT_A_MEMBER",
  "LEAGUE_NOT_FOUND",
  "INVALID_LEAGUE_OR_PASSWORD",
  "MUST_TRANSFER_ADMIN",
  "LEAGUE_LOCKED",
  "MATCH_NOT_FOUND",
  "PLAYER_NOT_FOUND",
  "GOAL_NOT_FOUND",
  "TEAMS_NOT_ASSIGNED",
  "ADVANCING_TEAM_REQUIRED",
  "COMPETITION_NOT_FOUND",
  "PREDICTIONS_LOCKED",
  "TEAM_REQUIRED",
  "CHAMPION_REQUIRES_TEAM",
  "REQUIRES_PLAYER",
  "CANNOT_ASSIGN_GROUP_TEAMS",
  "MEMBER_NOT_FOUND",
  "CANNOT_KICK_ADMIN",
  "ALREADY_ADMIN",
  "LEAGUE_HAS_MEMBERS",
  "ADMIN_CANNOT_LEAVE",
  "INVITE_NOT_FOUND",
  "INVITE_REVOKED",
  "INVITE_EXPIRED",
  "INVITE_MAX_USES",
  "INVALID_INPUT",
  "FOOTBALL_DATA_NOT_CONFIGURED",
]);

export function handleActionError(e: unknown): string {
  if (e instanceof Error) {
    if (e.message === "Forbidden") {
      return "FORBIDDEN";
    }
    if (e.message === "Unauthorized") {
      return "UNAUTHORIZED";
    }
    if (KNOWN_ERROR_CODES.has(e.message)) {
      return e.message;
    }
  }

  console.error("[handleActionError] Unhandled error:", e);
  return "UNKNOWN_ERROR";
}

export function isUniqueConstraintError(e: unknown, target?: string): boolean {
  if (!(e instanceof Prisma.PrismaClientKnownRequestError)) return false;
  if (e.code !== "P2002") return false;
  if (!target) return true;
  const meta = (e.meta?.target as string[] | string | undefined);
  const metaStr = Array.isArray(meta) ? meta.join(",") : (meta ?? "");
  return metaStr.toLowerCase().includes(target.toLowerCase());
}
