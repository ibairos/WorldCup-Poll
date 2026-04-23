"use server";

import { prisma } from "@/lib/prisma";
import { requireLeagueAdmin, requireAuth } from "@/lib/auth-utils";
import { handleActionError } from "@/lib/action-utils";
import { generateInviteLinkSchema, revokeInviteLinkSchema, joinViaInviteSchema } from "@/lib/validation/league";
import { revalidatePath } from "next/cache";

export async function generateInviteLinkAction(data: {
  leagueId: string;
  maxUses?: number;
  expiresInDays?: number;
}): Promise<{ error: string | null; token: string | null }> {
  try {
    const parsed = generateInviteLinkSchema.safeParse(data);
    if (!parsed.success) {
      return { error: "INVALID_INPUT", token: null };
    }

    const { leagueId, maxUses, expiresInDays } = parsed.data;

    const league = await prisma.league.findUnique({ where: { id: leagueId } });
    if (!league) {
      return { error: "LEAGUE_NOT_FOUND", token: null };
    }

    await requireLeagueAdmin(leagueId);

    const expiresAt = expiresInDays
      ? new Date(Date.now() + expiresInDays * 24 * 60 * 60 * 1000)
      : null;

    const inviteLink = await prisma.inviteLink.create({
      data: {
        leagueId,
        maxUses: maxUses ?? null,
        expiresAt,
      },
    });

    return { error: null, token: inviteLink.token };
  } catch (e) {
    return { error: handleActionError(e), token: null };
  }
}

export async function revokeInviteLinkAction(data: {
  inviteLinkId: string;
}): Promise<{ error: string | null }> {
  try {
    const parsed = revokeInviteLinkSchema.safeParse(data);
    if (!parsed.success) {
      return { error: "INVALID_INPUT" };
    }

    const inviteLink = await prisma.inviteLink.findUnique({
      where: { id: data.inviteLinkId },
    });

    if (!inviteLink) {
      return { error: "INVITE_NOT_FOUND" };
    }

    await requireLeagueAdmin(inviteLink.leagueId);

    await prisma.inviteLink.update({
      where: { id: data.inviteLinkId },
      data: { active: false },
    });

    return { error: null };
  } catch (e) {
    return { error: handleActionError(e) };
  }
}

export async function getInviteLinksAction(leagueId: string) {
  await requireLeagueAdmin(leagueId);

  const links = await prisma.inviteLink.findMany({
    where: { leagueId, active: true },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      token: true,
      maxUses: true,
      useCount: true,
      expiresAt: true,
      createdAt: true,
    },
  });

  return links;
}

function validateInviteLink(inviteLink: {
  active: boolean;
  expiresAt: Date | null;
  maxUses: number | null;
  useCount: number;
}): string | null {
  if (!inviteLink.active) {
    return "INVITE_REVOKED";
  }

  if (inviteLink.expiresAt && new Date(inviteLink.expiresAt) < new Date()) {
    return "INVITE_EXPIRED";
  }

  if (inviteLink.maxUses !== null && inviteLink.useCount >= inviteLink.maxUses) {
    return "INVITE_MAX_USES";
  }

  return null;
}

export async function getInviteInfoAction(token: string) {
  const inviteLink = await prisma.inviteLink.findUnique({
    where: { token },
    include: {
      league: {
        select: {
          id: true,
          name: true,
          _count: { select: { memberships: true } },
        },
      },
    },
  });

  if (!inviteLink) {
    return { error: "INVITE_NOT_FOUND" as const, invite: null };
  }

  const validationError = validateInviteLink(inviteLink);
  if (validationError) {
    return { error: validationError, invite: null };
  }

  return {
    error: null,
    invite: {
      token: inviteLink.token,
      leagueId: inviteLink.league.id,
      leagueName: inviteLink.league.name,
      memberCount: inviteLink.league._count.memberships,
    },
  };
}

export async function joinViaInviteAction(
  _prevState: { error?: string | null; success?: boolean; leagueId?: string | null },
  formData: FormData
) {
  try {
    const user = await requireAuth();

    const parsed = joinViaInviteSchema.safeParse({
      token: formData.get("token"),
      displayName: formData.get("displayName"),
    });

    if (!parsed.success) {
      return { error: "INVALID_INPUT", success: false, leagueId: null };
    }

    const { token, displayName } = parsed.data;

    const inviteLink = await prisma.inviteLink.findUnique({
      where: { token },
      include: { league: true },
    });

    if (!inviteLink) {
      return { error: "INVITE_NOT_FOUND", success: false, leagueId: null };
    }

    const validationError = validateInviteLink(inviteLink);
    if (validationError) {
      return { error: validationError, success: false, leagueId: null };
    }

    const existingMembership = await prisma.leagueMembership.findUnique({
      where: { userId_leagueId: { userId: user.id, leagueId: inviteLink.leagueId } },
    });

    if (existingMembership) {
      return { error: "ALREADY_MEMBER", success: false, leagueId: inviteLink.leagueId };
    }

    const existingDisplayName = await prisma.leagueMembership.findFirst({
      where: { leagueId: inviteLink.leagueId, displayName },
    });

    if (existingDisplayName) {
      return { error: "DISPLAY_NAME_TAKEN", success: false, leagueId: null };
    }

    await prisma.$transaction([
      prisma.leagueMembership.create({
        data: {
          userId: user.id,
          leagueId: inviteLink.leagueId,
          displayName,
          role: "MEMBER",
        },
      }),
      prisma.inviteLink.update({
        where: { id: inviteLink.id },
        data: { useCount: { increment: 1 } },
      }),
    ]);

    revalidatePath("/poll", "layout");

    return { error: null, success: true, leagueId: inviteLink.leagueId };
  } catch (e) {
    return { error: handleActionError(e), success: false, leagueId: null };
  }
}
