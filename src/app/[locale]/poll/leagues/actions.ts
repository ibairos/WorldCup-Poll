"use server";

import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-utils";
import { handleActionError } from "@/lib/action-utils";
import { createLeagueSchema, joinLeagueSchema, leaveLeagueSchema } from "@/lib/validation/league";
import { revalidatePath } from "next/cache";

export async function createLeagueAction(
  _prevState: { error?: string | null; leagueId?: string | null },
  formData: FormData
) {
  try {
    const user = await requireAuth();

    const parsed = createLeagueSchema.safeParse({
      name: formData.get("name"),
      password: formData.get("password"),
      displayName: formData.get("displayName"),
    });

    if (!parsed.success) {
      return { error: "INVALID_INPUT", leagueId: null };
    }

    const { name, password, displayName } = parsed.data;

    const existing = await prisma.league.findUnique({ where: { name } });
    if (existing) {
      return { error: "LEAGUE_NAME_EXISTS", leagueId: null };
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const league = await prisma.league.create({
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

    revalidatePath("/poll", "layout");
    return { error: null, leagueId: league.id };
  } catch (e) {
    return { error: handleActionError(e), leagueId: null };
  }
}

export async function joinLeagueAction(
  _prevState: { error?: string | null; success?: boolean },
  formData: FormData
) {
  try {
    const user = await requireAuth();

    const parsed = joinLeagueSchema.safeParse({
      leagueId: formData.get("leagueId"),
      password: formData.get("password"),
      displayName: formData.get("displayName"),
    });

    if (!parsed.success) {
      return { error: "INVALID_INPUT", success: false };
    }

    const { leagueId, password, displayName } = parsed.data;

    const league = await prisma.league.findUnique({ where: { id: leagueId } });
    if (!league) {
      return { error: "INVALID_LEAGUE_OR_PASSWORD", success: false };
    }

    const isValid = await bcrypt.compare(password, league.password);
    if (!isValid) {
      return { error: "INVALID_LEAGUE_OR_PASSWORD", success: false };
    }

    const existingMembership = await prisma.leagueMembership.findUnique({
      where: { userId_leagueId: { userId: user.id, leagueId } },
    });

    if (existingMembership) {
      return { error: "ALREADY_MEMBER", success: false };
    }

    const existingDisplayName = await prisma.leagueMembership.findFirst({
      where: { leagueId, displayName },
    });

    if (existingDisplayName) {
      return { error: "DISPLAY_NAME_TAKEN", success: false };
    }

    await prisma.leagueMembership.create({
      data: {
        userId: user.id,
        leagueId,
        displayName,
        role: "MEMBER",
      },
    });

    revalidatePath("/poll", "layout");
    
    return { error: null, success: true };
  } catch (e) {
    return { error: handleActionError(e), success: false };
  }
}

export async function leaveLeagueAction(
  _prevState: { error?: string | null; success?: boolean },
  formData: FormData
) {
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

    if (membership.role === "ADMIN") {
      const memberCount = await prisma.leagueMembership.count({
        where: { leagueId },
      });

      if (memberCount === 1) {
        await prisma.league.delete({ where: { id: leagueId } });
        revalidatePath("/poll", "layout");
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

    revalidatePath("/poll", "layout");
    
    return { error: null, success: true };
  } catch (e) {
    return { error: handleActionError(e), success: false };
  }
}
