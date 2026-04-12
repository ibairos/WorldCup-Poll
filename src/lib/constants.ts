export const GROUPS = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J", "K", "L"] as const;

export const KNOCKOUT_STAGES = [
  "ROUND_OF_32",
  "ROUND_OF_16",
  "QUARTER_FINAL",
  "SEMI_FINAL",
  "THIRD_PLACE",
  "FINAL",
] as const;

export const STAGE_LABELS: Record<string, string> = {
  GROUP: "Group Stage",
  ROUND_OF_32: "Round of 32",
  ROUND_OF_16: "Round of 16",
  QUARTER_FINAL: "Quarter-Finals",
  SEMI_FINAL: "Semi-Finals",
  THIRD_PLACE: "3rd Place",
  FINAL: "Final",
};

export const TOURNAMENT_PREDICTION_LABELS: Record<string, string> = {
  CHAMPION: "Champion",
  GOLDEN_BOOT: "Golden Boot",
  GOLDEN_BALL: "Golden Ball",
};
