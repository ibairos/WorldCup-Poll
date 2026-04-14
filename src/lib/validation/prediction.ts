import { z } from "zod";

export const createCupPredictionSchema = z.object({
  leagueId: z.string().min(1),
  competitionId: z.string().min(1),
});

export const matchPredictionItemSchema = z.object({
  matchId: z.string().min(1),
  predictedHomeScore: z.number().int().min(0),
  predictedAwayScore: z.number().int().min(0),
  predictedAdvancingTeamId: z.string().min(1).optional(),
  predictedHomeTeamId: z.string().min(1).optional(),
  predictedAwayTeamId: z.string().min(1).optional(),
}).refine((data) => {
  if (!data.predictedAdvancingTeamId) return true;
  if (!data.predictedHomeTeamId || !data.predictedAwayTeamId) return true;
  return data.predictedAdvancingTeamId === data.predictedHomeTeamId ||
    data.predictedAdvancingTeamId === data.predictedAwayTeamId;
}, { message: "Advancing team must be one of the match participants" });

export const submitMatchPredictionsSchema = z.object({
  cupPredictionId: z.string().min(1),
  predictions: z.array(matchPredictionItemSchema).min(1),
});

export const groupPositionPredictionItemSchema = z.object({
  group: z.string().length(1),
  firstPlaceTeamId: z.string().min(1),
  secondPlaceTeamId: z.string().min(1),
  thirdPlaceTeamId: z.string().min(1),
  fourthPlaceTeamId: z.string().min(1),
});

export const submitGroupPositionPredictionsSchema = z.object({
  cupPredictionId: z.string().min(1),
  predictions: z.array(groupPositionPredictionItemSchema).min(1).max(12),
});

export const advancementPredictionItemSchema = z.object({
  stage: z.enum(["ROUND_OF_32", "ROUND_OF_16", "QUARTER_FINAL", "SEMI_FINAL", "FINAL"]),
  teamId: z.string().min(1),
});

export const submitAdvancementPredictionsSchema = z.object({
  cupPredictionId: z.string().min(1),
  predictions: z.array(advancementPredictionItemSchema).min(1),
});

export const tournamentPredictionItemSchema = z.object({
  type: z.enum(["CHAMPION", "RUNNER_UP", "THIRD_PLACE", "GOLDEN_BOOT", "GOLDEN_BALL"]),
  teamId: z.string().optional(),
  playerId: z.string().optional(),
});

export const submitTournamentPredictionsSchema = z.object({
  cupPredictionId: z.string().min(1),
  predictions: z.array(tournamentPredictionItemSchema).min(1).max(3),
});

export const submitFullCupPredictionSchema = z.object({
  leagueId: z.string().min(1),
  competitionId: z.string().min(1),
  matchPredictions: z.array(matchPredictionItemSchema).min(104, "All 104 matches (72 group + 32 knockout) must be predicted"),
  groupPositionPredictions: z.array(groupPositionPredictionItemSchema).min(1).max(12),
  advancementPredictions: z.array(advancementPredictionItemSchema),
  tournamentPredictions: z.array(tournamentPredictionItemSchema).max(5),
});
