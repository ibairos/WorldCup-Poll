/**
 * One-shot remediation helpers for the 2026-06 bracket-wiring correction.
 *
 * Background: the R32 matchups were originally attached to the WRONG match
 * numbers (see `prisma/data/knockout-layout.ts` and commit 0aebf83). The set of
 * 16 matchups was correct, but 12 of them sat on a different match number than
 * FIFA assigns, which scrambled the bracket from the Round of 16 onward.
 *
 * Because every already-submitted prediction is stored against a `matchId`
 * (i.e. a specific match NUMBER) and knockout scoring compares the stored
 * `predictedHomeTeamId` / `predictedAwayTeamId` to the actual participants, the
 * fix to the layout must be accompanied by a one-time relocation of the
 * already-stored R32 prediction content onto the corrected match numbers.
 *
 * This module is pure (no Prisma / IO) so the relocation map can be unit
 * tested. The actual DB mutation lives in
 * `scripts/remediate-bracket-predictions.ts`.
 */

/**
 * R32 prediction relocation map: OLD match number → NEW match number.
 *
 * Each entry says "the matchup that USED to live on match <key> now lives on
 * match <value>". Therefore the prediction content a user stored on the old
 * match must be MOVED to the new match. The matchup label is included purely
 * for auditing — it is identical on both sides (same FIFA matchup, just a
 * different number), and crucially the home/away ORIENTATION is preserved, so
 * `predictedHomeTeamId` / `predictedAwayTeamId` remain valid after the move.
 *
 *   old → new   matchup (unchanged)
 *    73 → 73    Runner-up A vs Runner-up B        (fixed)
 *    74 → 76    Winner C vs Runner-up F
 *    75 → 74    Winner E vs 3rd A/B/C/D/F
 *    76 → 75    Winner F vs Runner-up C
 *    77 → 78    Runner-up E vs Runner-up I
 *    78 → 77    Winner I vs 3rd C/D/F/G/H
 *    79 → 79    Winner A vs 3rd C/E/F/H/I         (fixed)
 *    80 → 80    Winner L vs 3rd E/H/I/J/K         (fixed)
 *    81 → 82    Winner G vs 3rd A/E/H/I/J
 *    82 → 81    Winner D vs 3rd B/E/F/I/J
 *    83 → 84    Winner H vs Runner-up J
 *    84 → 83    Runner-up K vs Runner-up L
 *    85 → 85    Winner B vs 3rd E/F/G/I/J         (fixed)
 *    86 → 88    Runner-up D vs Runner-up G
 *    87 → 86    Winner J vs Runner-up H
 *    88 → 87    Winner K vs 3rd D/E/I/J/L
 */
export const R32_OLD_TO_NEW_MATCH_NUMBER: Readonly<Record<number, number>> = {
  73: 73,
  74: 76,
  75: 74,
  76: 75,
  77: 78,
  78: 77,
  79: 79,
  80: 80,
  81: 82,
  82: 81,
  83: 84,
  84: 83,
  85: 85,
  86: 88,
  87: 86,
  88: 87,
};

/** The 16 Round-of-32 match numbers. */
export const R32_MATCH_NUMBERS: readonly number[] = Array.from(
  { length: 16 },
  (_, i) => 73 + i,
);

/**
 * Knockout match numbers from the Round of 16 onward (89–104). Predictions on
 * these matches are NOT losslessly recoverable after the wiring fix (4 of 8
 * R16 matchups changed, cascading into QF/SF/Final), so they are reset for
 * in-app re-entry.
 */
export const R16_ONWARD_MATCH_NUMBERS: readonly number[] = Array.from(
  { length: 16 },
  (_, i) => 89 + i,
);

/**
 * Validate that `R32_OLD_TO_NEW_MATCH_NUMBER` is a bijection over the 16 R32
 * match numbers (every R32 number appears exactly once as a key and once as a
 * value). A non-bijection would drop or duplicate predictions during the move.
 */
export function isR32RelocationBijection(
  map: Readonly<Record<number, number>> = R32_OLD_TO_NEW_MATCH_NUMBER,
): boolean {
  const keys = Object.keys(map).map(Number).sort((a, b) => a - b);
  const values = Object.values(map).sort((a, b) => a - b);
  const expected = [...R32_MATCH_NUMBERS].sort((a, b) => a - b);

  if (keys.length !== expected.length) return false;
  for (let i = 0; i < expected.length; i++) {
    if (keys[i] !== expected[i]) return false;
    if (values[i] !== expected[i]) return false;
  }
  return true;
}

/** A minimal projection of a stored R32 match prediction, keyed by match number. */
export interface R32PredictionContent {
  predictedHomeScore: number;
  predictedAwayScore: number;
  predictedHomeTeamId: string | null;
  predictedAwayTeamId: string | null;
  predictedAdvancingTeamId: string | null;
}

/**
 * Given a single user's R32 predictions keyed by their CURRENT (old) match
 * number, return the desired content keyed by NEW match number after applying
 * the relocation map.
 *
 * Pure and order-independent: it reads all source content first, then assigns
 * to targets, so the 3-cycles in the permutation (e.g. 74→76→75→74) are handled
 * correctly without clobbering. Match numbers absent from the input are simply
 * absent from the output (the caller decides how to handle gaps).
 */
export function relocateR32Predictions(
  bySourceMatchNumber: Map<number, R32PredictionContent>,
  map: Readonly<Record<number, number>> = R32_OLD_TO_NEW_MATCH_NUMBER,
): Map<number, R32PredictionContent> {
  const byTargetMatchNumber = new Map<number, R32PredictionContent>();
  for (const [source, content] of bySourceMatchNumber.entries()) {
    const target = map[source];
    if (target === undefined) continue;
    byTargetMatchNumber.set(target, content);
  }
  return byTargetMatchNumber;
}
