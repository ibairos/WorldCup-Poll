import { describe, expect, it } from "vitest";
import {
  computeMatchPredictionPoints,
  type MatchPredictionScoringInput,
} from "@/lib/scoring/match-scoring";

const rules = new Map<string, number>([
  ["GROUP_CORRECT_OUTCOME", 1],
  ["GROUP_EXACT_SCORE", 2],
  ["ROUND_OF_16_CORRECT_OUTCOME", 2],
  ["ROUND_OF_16_EXACT_SCORE", 3],
]);

function input(overrides: Partial<MatchPredictionScoringInput>): MatchPredictionScoringInput {
  return {
    predictedHomeScore: 0,
    predictedAwayScore: 0,
    predictedHomeTeamId: null,
    predictedAwayTeamId: null,
    actualHomeScore: 0,
    actualAwayScore: 0,
    actualHomeTeamId: null,
    actualAwayTeamId: null,
    stage: "GROUP",
    ...overrides,
  };
}

describe("computeMatchPredictionPoints", () => {
  describe("group stage (teams fixed, no gating)", () => {
    it("awards outcome points for a correct result", () => {
      const points = computeMatchPredictionPoints(
        input({ predictedHomeScore: 2, predictedAwayScore: 0, actualHomeScore: 1, actualAwayScore: 0 }),
        rules
      );
      expect(points).toBe(1);
    });

    it("stacks outcome and exact score points", () => {
      const points = computeMatchPredictionPoints(
        input({ predictedHomeScore: 2, predictedAwayScore: 0, actualHomeScore: 2, actualAwayScore: 0 }),
        rules
      );
      expect(points).toBe(3);
    });

    it("is unaffected by predicted team ids", () => {
      const points = computeMatchPredictionPoints(
        input({
          predictedHomeScore: 1,
          predictedAwayScore: 1,
          actualHomeScore: 1,
          actualAwayScore: 1,
          predictedHomeTeamId: null,
          predictedAwayTeamId: null,
        }),
        rules
      );
      expect(points).toBe(3);
    });

  });

  describe("knockout stage (gated on correct teams)", () => {
    it("scores normally when both predicted teams match the actual teams", () => {
      const points = computeMatchPredictionPoints(
        input({
          stage: "ROUND_OF_16",
          predictedHomeScore: 2,
          predictedAwayScore: 1,
          actualHomeScore: 2,
          actualAwayScore: 1,
          predictedHomeTeamId: "team-a",
          predictedAwayTeamId: "team-b",
          actualHomeTeamId: "team-a",
          actualAwayTeamId: "team-b",
        }),
        rules
      );
      expect(points).toBe(5);
    });

    it("scores 0 when the predicted home team is wrong", () => {
      const points = computeMatchPredictionPoints(
        input({
          stage: "ROUND_OF_16",
          predictedHomeScore: 2,
          predictedAwayScore: 1,
          actualHomeScore: 2,
          actualAwayScore: 1,
          predictedHomeTeamId: "team-x",
          predictedAwayTeamId: "team-b",
          actualHomeTeamId: "team-a",
          actualAwayTeamId: "team-b",
        }),
        rules
      );
      expect(points).toBe(0);
    });

    it("scores 0 when the predicted away team is wrong", () => {
      const points = computeMatchPredictionPoints(
        input({
          stage: "ROUND_OF_16",
          predictedHomeScore: 2,
          predictedAwayScore: 1,
          actualHomeScore: 2,
          actualAwayScore: 1,
          predictedHomeTeamId: "team-a",
          predictedAwayTeamId: "team-y",
          actualHomeTeamId: "team-a",
          actualAwayTeamId: "team-b",
        }),
        rules
      );
      expect(points).toBe(0);
    });

    it("scores 0 when the teams are correct but swapped (orientation matters)", () => {
      const points = computeMatchPredictionPoints(
        input({
          stage: "ROUND_OF_16",
          predictedHomeScore: 1,
          predictedAwayScore: 2,
          actualHomeScore: 2,
          actualAwayScore: 1,
          predictedHomeTeamId: "team-b",
          predictedAwayTeamId: "team-a",
          actualHomeTeamId: "team-a",
          actualAwayTeamId: "team-b",
        }),
        rules
      );
      expect(points).toBe(0);
    });

    it("scores 0 when predicted team ids are missing", () => {
      const points = computeMatchPredictionPoints(
        input({
          stage: "ROUND_OF_16",
          predictedHomeScore: 2,
          predictedAwayScore: 1,
          actualHomeScore: 2,
          actualAwayScore: 1,
          predictedHomeTeamId: null,
          predictedAwayTeamId: null,
          actualHomeTeamId: "team-a",
          actualAwayTeamId: "team-b",
        }),
        rules
      );
      expect(points).toBe(0);
    });

    it("awards only the outcome bonus when teams match but score is not exact", () => {
      const points = computeMatchPredictionPoints(
        input({
          stage: "ROUND_OF_16",
          predictedHomeScore: 3,
          predictedAwayScore: 1,
          actualHomeScore: 2,
          actualAwayScore: 1,
          predictedHomeTeamId: "team-a",
          predictedAwayTeamId: "team-b",
          actualHomeTeamId: "team-a",
          actualAwayTeamId: "team-b",
        }),
        rules
      );
      expect(points).toBe(2);
    });
  });
});
