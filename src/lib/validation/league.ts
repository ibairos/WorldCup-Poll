import { z } from "zod";

export const createLeagueSchema = z.object({
  name: z.string().min(3, "Name must be at least 3 characters").max(50, "Name must be at most 50 characters"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  displayName: z.string().min(2, "Display name must be at least 2 characters").max(30, "Display name must be at most 30 characters"),
});

export const joinLeagueSchema = z.object({
  leagueId: z.string().min(1),
  password: z.string().min(1, "Password is required"),
  displayName: z.string().min(2, "Display name must be at least 2 characters").max(30, "Display name must be at most 30 characters"),
});

export const leaveLeagueSchema = z.object({
  leagueId: z.string().min(1),
});

export const generateInviteLinkSchema = z.object({
  leagueId: z.string().min(1),
  maxUses: z.number().int().min(1).optional(),
  expiresInDays: z.number().int().min(1).max(365).optional(),
});

export const revokeInviteLinkSchema = z.object({
  inviteLinkId: z.string().min(1),
});

export const joinViaInviteSchema = z.object({
  token: z.string().min(1),
  displayName: z.string().min(2, "Display name must be at least 2 characters").max(30, "Display name must be at most 30 characters"),
});
