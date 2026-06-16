import { z } from "zod";

export const enterMatchResultSchema = z.object({
  matchId: z.string().min(1),
  homeScore: z.number().int().min(0),
  awayScore: z.number().int().min(0),
  homePenaltyScore: z.number().int().min(0).optional(),
  awayPenaltyScore: z.number().int().min(0).optional(),
  advancingTeamId: z.string().min(1).optional(),
});

export const lockPredictionsSchema = z.object({
  competitionId: z.string().min(1),
});

export const knockoutReentrySchema = z.object({
  competitionId: z.string().min(1),
});

export const assignKnockoutTeamSchema = z.object({
  matchId: z.string().min(1),
  homeTeamId: z.string().min(1).optional(),
  awayTeamId: z.string().min(1).optional(),
});

export const setTournamentResultSchema = z.object({
  competitionId: z.string().min(1),
  type: z.enum(["CHAMPION", "RUNNER_UP", "THIRD_PLACE", "GOLDEN_BOOT", "GOLDEN_BALL"]),
  teamId: z.string().min(1).optional(),
  playerId: z.string().min(1).optional(),
});

export const enterGoalSchema = z.object({
  matchId: z.string().min(1),
  playerId: z.string().min(1),
  minute: z.number().int().min(1).max(150),
  type: z.enum(["NORMAL", "OWN_GOAL", "PENALTY", "PENALTY_SHOOTOUT"]),
});

export const deleteGoalSchema = z.object({
  goalId: z.string().min(1),
});

export const deleteLeagueSchema = z.object({
  leagueId: z.string().min(1),
});

export const kickMemberSchema = z.object({
  membershipId: z.string().min(1),
});

export const promoteMemberSchema = z.object({
  membershipId: z.string().min(1),
});
