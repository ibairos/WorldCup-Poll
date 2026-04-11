import { z } from "zod";

export const createLeagueSchema = z.object({
  name: z.string().min(3, "Name must be at least 3 characters").max(50, "Name must be at most 50 characters"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  displayName: z.string().min(2, "Display name must be at least 2 characters").max(30, "Display name must be at most 30 characters"),
});

export const joinLeagueSchema = z.object({
  leagueId: z.string().min(1),
  password: z.string().min(8, "Password must be at least 8 characters"),
  displayName: z.string().min(2, "Display name must be at least 2 characters").max(30, "Display name must be at most 30 characters"),
});

export const leaveLeagueSchema = z.object({
  leagueId: z.string().min(1),
});
