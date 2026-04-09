"use server";

import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { requireAuth, requireAdmin } from "@/lib/auth-utils";
import { createLeagueSchema, joinLeagueSchema, leaveLeagueSchema } from "@/lib/validation/league";
import { revalidatePath } from "next/cache";

export async function createLeagueAction(
  _prevState: { error?: string | null; leagueId?: string | null },
  formData: FormData
) {
  try {
    const user = await requireAdmin();

    const parsed = createLeagueSchema.safeParse({
      name: formData.get("name"),
      password: formData.get("password"),
    });

    if (!parsed.success) {
      return { error: parsed.error.issues[0]?.message ?? "Invalid input.", leagueId: null };
    }

    const { name, password } = parsed.data;

    const existing = await prisma.league.findUnique({ where: { name } });
    if (existing) {
      return { error: "A league with this name already exists.", leagueId: null };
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
            displayName: user.name ?? "Admin",
            role: "ADMIN",
          },
        },
      },
    });

    revalidatePath("/poll/leagues");
    return { error: null, leagueId: league.id };
  } catch (e) {
    if (e instanceof Error && e.message === "Forbidden") {
      return { error: "Only site admins can create leagues.", leagueId: null };
    }
    if (e instanceof Error && e.message === "Unauthorized") {
      return { error: "You must be signed in.", leagueId: null };
    }
    return { error: "Something went wrong.", leagueId: null };
  }
}

export async function joinLeagueAction(
  _prevState: { error?: string | null },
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
      return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
    }

    const { leagueId, password, displayName } = parsed.data;

    const league = await prisma.league.findUnique({ where: { id: leagueId } });
    if (!league) {
      return { error: "Invalid league or password." };
    }

    const isValid = await bcrypt.compare(password, league.password);
    if (!isValid) {
      return { error: "Invalid league or password." };
    }

    const existingMembership = await prisma.leagueMembership.findUnique({
      where: { userId_leagueId: { userId: user.id, leagueId } },
    });

    if (existingMembership) {
      return { error: "You are already a member of this league." };
    }

    await prisma.leagueMembership.create({
      data: {
        userId: user.id,
        leagueId,
        displayName,
        role: "MEMBER",
      },
    });

    revalidatePath("/poll/leagues");
    revalidatePath(`/poll/leagues/${leagueId}`);
    return { error: null };
  } catch (e) {
    if (e instanceof Error && e.message === "Unauthorized") {
      return { error: "You must be signed in." };
    }
    return { error: "Something went wrong." };
  }
}

export async function leaveLeagueAction(
  _prevState: { error?: string | null },
  formData: FormData
) {
  try {
    const user = await requireAuth();

    const parsed = leaveLeagueSchema.safeParse({
      leagueId: formData.get("leagueId"),
    });

    if (!parsed.success) {
      return { error: "Invalid input." };
    }

    const { leagueId } = parsed.data;

    const membership = await prisma.leagueMembership.findUnique({
      where: { userId_leagueId: { userId: user.id, leagueId } },
    });

    if (!membership) {
      return { error: "You are not a member of this league." };
    }

    if (membership.role === "ADMIN") {
      return { error: "League administrators cannot leave their own league." };
    }

    await prisma.leagueMembership.delete({
      where: { id: membership.id },
    });

    revalidatePath("/poll/leagues");
    revalidatePath(`/poll/leagues/${leagueId}`);
    return { error: null };
  } catch (e) {
    if (e instanceof Error && e.message === "Unauthorized") {
      return { error: "You must be signed in." };
    }
    return { error: "Something went wrong." };
  }
}
