"use server";

import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-utils";
import { handleActionError, isUniqueConstraintError, isCompetitionLocked } from "@/lib/action-utils";
import { createLeagueSchema, joinLeagueSchema, leaveLeagueSchema } from "@/lib/validation/league";
import { revalidatePath } from "next/cache";

type FieldErrors = Partial<Record<"name" | "password" | "displayName" | "leagueId", string>>;

export type CreateLeagueState = {
  error: string | null;
  fieldErrors: FieldErrors | null;
  leagueId: string | null;
};

export type JoinLeagueState = {
  error: string | null;
  fieldErrors: FieldErrors | null;
  success: boolean;
};

export type LeaveLeagueState = {
  error: string | null;
  success: boolean;
};

function getFieldErrorsFromZod(
  flattened: { fieldErrors: Record<string, string[] | undefined> }
): FieldErrors {
  const result: FieldErrors = {};
  for (const [key, value] of Object.entries(flattened.fieldErrors)) {
    if (value && value.length > 0) {
      result[key as keyof FieldErrors] = value[0];
    }
  }
  return result;
}

export async function createLeagueAction(
  _prevState: CreateLeagueState,
  formData: FormData
): Promise<CreateLeagueState> {
  try {
    const user = await requireAuth();

    const parsed = createLeagueSchema.safeParse({
      name: formData.get("name"),
      password: formData.get("password"),
      displayName: formData.get("displayName"),
    });

    if (!parsed.success) {
      return {
        error: "INVALID_INPUT",
        fieldErrors: getFieldErrorsFromZod(parsed.error.flatten()),
        leagueId: null,
      };
    }

    const { name, password, displayName } = parsed.data;

    const hashedPassword = await bcrypt.hash(password, 10);

    let league;
    try {
      league = await prisma.league.create({
        data: {
          name,
          password: hashedPassword,
          createdById: user.id,
          memberships: {
            create: {
              userId: user.id,
              displayName,
              role: "ADMIN",
            },
          },
        },
      });
    } catch (e) {
      if (isUniqueConstraintError(e, "name")) {
        return {
          error: "LEAGUE_NAME_EXISTS",
          fieldErrors: { name: "LEAGUE_NAME_EXISTS" },
          leagueId: null,
        };
      }
      throw e;
    }

    revalidatePath("/poll/leagues");
    revalidatePath("/poll/admin/leagues");
    revalidatePath("/poll");

    return { error: null, fieldErrors: null, leagueId: league.id };
  } catch (e) {
    return { error: handleActionError(e), fieldErrors: null, leagueId: null };
  }
}

export async function joinLeagueAction(
  _prevState: JoinLeagueState,
  formData: FormData
): Promise<JoinLeagueState> {
  try {
    const user = await requireAuth();

    const parsed = joinLeagueSchema.safeParse({
      leagueId: formData.get("leagueId"),
      password: formData.get("password"),
      displayName: formData.get("displayName"),
    });

    if (!parsed.success) {
      return {
        error: "INVALID_INPUT",
        fieldErrors: getFieldErrorsFromZod(parsed.error.flatten()),
        success: false,
      };
    }

    const { leagueId, password, displayName } = parsed.data;

    const league = await prisma.league.findUnique({ where: { id: leagueId } });
    if (!league) {
      return { error: "INVALID_LEAGUE_OR_PASSWORD", fieldErrors: null, success: false };
    }

    const isValid = await bcrypt.compare(password, league.password);
    if (!isValid) {
      return {
        error: "INVALID_LEAGUE_OR_PASSWORD",
        fieldErrors: { password: "INVALID_LEAGUE_OR_PASSWORD" },
        success: false,
      };
    }

    const existingMembership = await prisma.leagueMembership.findUnique({
      where: { userId_leagueId: { userId: user.id, leagueId } },
    });

    if (existingMembership) {
      return { error: "ALREADY_MEMBER", fieldErrors: null, success: false };
    }

    const existingDisplayName = await prisma.leagueMembership.findFirst({
      where: { leagueId, displayName: { equals: displayName, mode: "insensitive" } },
    });

    if (existingDisplayName) {
      return {
        error: "DISPLAY_NAME_TAKEN",
        fieldErrors: { displayName: "DISPLAY_NAME_TAKEN" },
        success: false,
      };
    }

    try {
      await prisma.leagueMembership.create({
        data: {
          userId: user.id,
          leagueId,
          displayName,
          role: "MEMBER",
        },
      });
    } catch (e) {
      if (isUniqueConstraintError(e)) {
        return { error: "ALREADY_MEMBER", fieldErrors: null, success: false };
      }
      throw e;
    }

    revalidatePath("/poll/leagues");
    revalidatePath("/poll");

    return { error: null, fieldErrors: null, success: true };
  } catch (e) {
    return { error: handleActionError(e), fieldErrors: null, success: false };
  }
}

export async function leaveLeagueAction(
  _prevState: LeaveLeagueState,
  formData: FormData
): Promise<LeaveLeagueState> {
  try {
    const user = await requireAuth();

    const parsed = leaveLeagueSchema.safeParse({
      leagueId: formData.get("leagueId"),
    });

    if (!parsed.success) {
      return { error: "INVALID_INPUT", success: false };
    }

    const { leagueId } = parsed.data;

    const membership = await prisma.leagueMembership.findUnique({
      where: { userId_leagueId: { userId: user.id, leagueId } },
    });

    if (!membership) {
      return { error: "NOT_A_MEMBER", success: false };
    }

    if (membership.role !== "ADMIN") {
      const competition = await prisma.competition.findFirst({
        select: { predictionsLockedAt: true },
      });

      if (isCompetitionLocked(competition)) {
        return { error: "LEAGUE_LOCKED", success: false };
      }
    }

    if (membership.role === "ADMIN") {
      const memberCount = await prisma.leagueMembership.count({
        where: { leagueId },
      });

      if (memberCount === 1) {
        await prisma.league.delete({ where: { id: leagueId } });
        revalidatePath("/poll/leagues");
        revalidatePath("/poll");
        return { error: null, success: true };
      }

      const otherAdminCount = await prisma.leagueMembership.count({
        where: { leagueId, role: "ADMIN", userId: { not: user.id } },
      });

      if (otherAdminCount === 0) {
        return { error: "MUST_TRANSFER_ADMIN", success: false };
      }
    }

    await prisma.leagueMembership.delete({
      where: { id: membership.id },
    });

    revalidatePath("/poll/leagues");
    revalidatePath("/poll");

    return { error: null, success: true };
  } catch (e) {
    return { error: handleActionError(e), success: false };
  }
}
