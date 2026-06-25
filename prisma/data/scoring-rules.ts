/**
 * Canonical scoring-rule definitions — single source of truth.
 *
 * Both `prisma/seed.ts` and `scripts/fix-scoring-rules.ts` import from here so
 * the seeded values and any operational rule-refresh can never drift apart.
 *
 * ── Easy to modify: change point values here ──────────
 */

export interface ScoringRuleDefinition {
  name: string;
  points: number;
}

export const SCORING_RULES: ScoringRuleDefinition[] = [
  // Match predictions — Group stage (max 3 per match)
  { name: "GROUP_CORRECT_OUTCOME", points: 1 },
  { name: "GROUP_EXACT_SCORE", points: 2 },
  // Match predictions — Round of 32 (max 3 per match)
  { name: "ROUND_OF_32_CORRECT_OUTCOME", points: 1 },
  { name: "ROUND_OF_32_EXACT_SCORE", points: 2 },
  // Match predictions — Round of 16 (max 5 per match)
  { name: "ROUND_OF_16_CORRECT_OUTCOME", points: 2 },
  { name: "ROUND_OF_16_EXACT_SCORE", points: 3 },
  // Match predictions — Quarter-finals (max 6 per match)
  { name: "QUARTER_FINAL_CORRECT_OUTCOME", points: 2 },
  { name: "QUARTER_FINAL_EXACT_SCORE", points: 4 },
  // Match predictions — Semi-finals (max 7 per match)
  { name: "SEMI_FINAL_CORRECT_OUTCOME", points: 3 },
  { name: "SEMI_FINAL_EXACT_SCORE", points: 4 },
  // Match predictions — Third-place match (max 5 per match)
  { name: "THIRD_PLACE_CORRECT_OUTCOME", points: 2 },
  { name: "THIRD_PLACE_EXACT_SCORE", points: 3 },
  // Match predictions — Final (max 8 per match)
  { name: "FINAL_CORRECT_OUTCOME", points: 3 },
  { name: "FINAL_EXACT_SCORE", points: 5 },
  // Advancement predictions (per correct team, escalating)
  { name: "ADVANCEMENT_ROUND_OF_32", points: 1 },
  { name: "ADVANCEMENT_ROUND_OF_16", points: 2 },
  { name: "ADVANCEMENT_QUARTER_FINAL", points: 3 },
  { name: "ADVANCEMENT_SEMI_FINAL", points: 4 },
  { name: "ADVANCEMENT_FINAL", points: 5 },
  // Group position predictions (per correct team-position pick)
  { name: "GROUP_POSITION_CORRECT", points: 1 },
  // Tournament predictions
  { name: "CHAMPION", points: 15 },
  { name: "RUNNER_UP", points: 7 },
  { name: "THIRD_PLACE", points: 3 },
  { name: "GOLDEN_BOOT", points: 5 },
  { name: "GOLDEN_BALL", points: 5 },
];

/**
 * Legacy rules that the current scoring engine no longer reads. They may still
 * exist in older databases that were seeded before the scoring rebalance
 * (commit eda8fa5). The fix-scoring-rules script removes them.
 */
export const ORPHAN_RULE_NAMES: string[] = [
  "GROUP_CORRECT_GOAL_DIFFERENCE",
  "ROUND_OF_32_CORRECT_GOAL_DIFFERENCE",
  "ROUND_OF_16_CORRECT_GOAL_DIFFERENCE",
  "QUARTER_FINAL_CORRECT_GOAL_DIFFERENCE",
  "SEMI_FINAL_CORRECT_GOAL_DIFFERENCE",
  "THIRD_PLACE_CORRECT_GOAL_DIFFERENCE",
  "FINAL_CORRECT_GOAL_DIFFERENCE",
  "GROUP_POSITION_FIRST",
  "GROUP_POSITION_SECOND",
  "GROUP_POSITION_THIRD",
  "GROUP_POSITION_FOURTH",
];
