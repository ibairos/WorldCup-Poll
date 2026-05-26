import { z } from "zod";

const leagueNameSchema = z
  .string()
  .trim()
  .min(3, "NAME_TOO_SHORT")
  .max(50, "NAME_TOO_LONG");

const leaguePasswordSchema = z
  .string()
  .min(8, "PASSWORD_TOO_SHORT")
  .max(72, "PASSWORD_TOO_LONG");

const displayNameSchema = z
  .string()
  .trim()
  .min(2, "DISPLAY_NAME_TOO_SHORT")
  .max(30, "DISPLAY_NAME_TOO_LONG");

export const createLeagueSchema = z.object({
  name: leagueNameSchema,
  password: leaguePasswordSchema,
  displayName: displayNameSchema,
});

export const joinLeagueSchema = z.object({
  leagueId: z.string().min(1),
  password: leaguePasswordSchema,
  displayName: displayNameSchema,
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
