/**
 * FIFA 2026 World Cup knockout-stage bracket layout.
 *
 * Single source of truth for `placeholderHome` / `placeholderAway` strings
 * and per-match datetimes for matches 73–104. Used by:
 *   - prisma/seed.ts                     (fresh-DB seeding)
 *   - scripts/fix-bracket-placeholders.ts (in-place migration of existing DBs)
 *
 * Source: FIFA Tournament Regulations, Annex C, and the official FIFA World
 * Cup 26 Match Schedule. Cross-checked against the Wikipedia "2026 FIFA World
 * Cup knockout stage" bracket (which cites the FIFA regulations PDF) — see
 * docs/group-stage-tiebreaker-fix-plan.md §3.4–3.7 and Appendix A.
 *
 * IMPORTANT (2026-06 correction): the R32 matchups were previously attached to
 * the WRONG match numbers. The set of 16 matchups was correct, but 12 of them
 * sat on a different match number than FIFA assigns, and because the R16
 * pairings reference R32 by match NUMBER, this scrambled who-plays-who from the
 * Round of 16 onward. The R32 placeholders below and the two affected R16
 * references (matches 89 and 90) are now realigned to FIFA's published bracket.
 *
 * Datetimes are intentionally preserved against their match NUMBER (not moved
 * with the matchup) to avoid changing scheduled match windows; only placeholder
 * strings are corrected. `scripts/fix-bracket-placeholders.ts` likewise only
 * updates placeholderHome/placeholderAway and never datetimes. Revisit the
 * kickoff schedule separately if precise per-match timing matters.
 */

export interface KnockoutPlaceholder {
  matchNumber: number;
  placeholderHome: string;
  placeholderAway: string;
  datetime: string;
}

/**
 * Round of 32 — matches 73–88 (FIFA Annex C / official match schedule).
 *
 * Datetimes are kept attached to their match number from the original seed
 * (match 73 keeps `2026-06-28T18:00:00Z`, etc.); only the placeholder strings
 * are realigned to FIFA's published bracket.
 */
export const R32_PLACEHOLDERS: KnockoutPlaceholder[] = [
  { matchNumber: 73, placeholderHome: "Runner-up Group A", placeholderAway: "Runner-up Group B", datetime: "2026-06-28T18:00:00Z" },
  { matchNumber: 74, placeholderHome: "Winner Group E", placeholderAway: "3rd Group A/B/C/D/F", datetime: "2026-06-28T21:00:00Z" },
  { matchNumber: 75, placeholderHome: "Winner Group F", placeholderAway: "Runner-up Group C", datetime: "2026-06-29T18:00:00Z" },
  { matchNumber: 76, placeholderHome: "Winner Group C", placeholderAway: "Runner-up Group F", datetime: "2026-06-29T21:00:00Z" },
  { matchNumber: 77, placeholderHome: "Winner Group I", placeholderAway: "3rd Group C/D/F/G/H", datetime: "2026-06-30T18:00:00Z" },
  { matchNumber: 78, placeholderHome: "Runner-up Group E", placeholderAway: "Runner-up Group I", datetime: "2026-06-30T21:00:00Z" },
  { matchNumber: 79, placeholderHome: "Winner Group A", placeholderAway: "3rd Group C/E/F/H/I", datetime: "2026-07-01T18:00:00Z" },
  { matchNumber: 80, placeholderHome: "Winner Group L", placeholderAway: "3rd Group E/H/I/J/K", datetime: "2026-07-01T21:00:00Z" },
  { matchNumber: 81, placeholderHome: "Winner Group D", placeholderAway: "3rd Group B/E/F/I/J", datetime: "2026-07-02T18:00:00Z" },
  { matchNumber: 82, placeholderHome: "Winner Group G", placeholderAway: "3rd Group A/E/H/I/J", datetime: "2026-07-02T21:00:00Z" },
  { matchNumber: 83, placeholderHome: "Runner-up Group K", placeholderAway: "Runner-up Group L", datetime: "2026-07-03T18:00:00Z" },
  { matchNumber: 84, placeholderHome: "Winner Group H", placeholderAway: "Runner-up Group J", datetime: "2026-07-03T21:00:00Z" },
  { matchNumber: 85, placeholderHome: "Winner Group B", placeholderAway: "3rd Group E/F/G/I/J", datetime: "2026-06-28T15:00:00Z" },
  { matchNumber: 86, placeholderHome: "Winner Group J", placeholderAway: "Runner-up Group H", datetime: "2026-06-29T15:00:00Z" },
  { matchNumber: 87, placeholderHome: "Winner Group K", placeholderAway: "3rd Group D/E/I/J/L", datetime: "2026-06-30T15:00:00Z" },
  { matchNumber: 88, placeholderHome: "Runner-up Group D", placeholderAway: "Runner-up Group G", datetime: "2026-07-01T15:00:00Z" },
];

/**
 * Round of 16 — matches 89–96. Each entry pairs the winners of two
 * specific R32 matches (NOT a sequential `73 vs 74` pairing — see
 * Appendix A for the FIFA-published cross-bracket layout).
 *
 * FIFA pairs match 89 = Winner 74 vs Winner 77 and match 90 = Winner 73 vs
 * Winner 75. Datetimes are inherited from the original `seed.ts` schedule.
 */
export const R16_PAIRINGS: KnockoutPlaceholder[] = [
  { matchNumber: 89, placeholderHome: "Winner Match 74", placeholderAway: "Winner Match 77", datetime: "2026-07-04T18:00:00Z" },
  { matchNumber: 90, placeholderHome: "Winner Match 73", placeholderAway: "Winner Match 75", datetime: "2026-07-04T21:00:00Z" },
  { matchNumber: 91, placeholderHome: "Winner Match 76", placeholderAway: "Winner Match 78", datetime: "2026-07-05T18:00:00Z" },
  { matchNumber: 92, placeholderHome: "Winner Match 79", placeholderAway: "Winner Match 80", datetime: "2026-07-05T21:00:00Z" },
  { matchNumber: 93, placeholderHome: "Winner Match 83", placeholderAway: "Winner Match 84", datetime: "2026-07-06T18:00:00Z" },
  { matchNumber: 94, placeholderHome: "Winner Match 81", placeholderAway: "Winner Match 82", datetime: "2026-07-06T21:00:00Z" },
  { matchNumber: 95, placeholderHome: "Winner Match 86", placeholderAway: "Winner Match 88", datetime: "2026-07-07T18:00:00Z" },
  { matchNumber: 96, placeholderHome: "Winner Match 85", placeholderAway: "Winner Match 87", datetime: "2026-07-07T21:00:00Z" },
];

/**
 * Quarter-finals — matches 97–100. References R16 winners (89–96).
 */
export const QF_PAIRINGS: KnockoutPlaceholder[] = [
  { matchNumber: 97, placeholderHome: "Winner Match 89", placeholderAway: "Winner Match 90", datetime: "2026-07-09T18:00:00Z" },
  { matchNumber: 98, placeholderHome: "Winner Match 93", placeholderAway: "Winner Match 94", datetime: "2026-07-09T21:00:00Z" },
  { matchNumber: 99, placeholderHome: "Winner Match 91", placeholderAway: "Winner Match 92", datetime: "2026-07-10T18:00:00Z" },
  { matchNumber: 100, placeholderHome: "Winner Match 95", placeholderAway: "Winner Match 96", datetime: "2026-07-10T21:00:00Z" },
];

/**
 * Semi-finals — matches 101–102. References QF winners (97–100).
 */
export const SF_PAIRINGS: KnockoutPlaceholder[] = [
  { matchNumber: 101, placeholderHome: "Winner Match 97", placeholderAway: "Winner Match 98", datetime: "2026-07-14T21:00:00Z" },
  { matchNumber: 102, placeholderHome: "Winner Match 99", placeholderAway: "Winner Match 100", datetime: "2026-07-15T21:00:00Z" },
];

/**
 * Third-place playoff — match 103. Pairs the two losing semi-finalists.
 */
export const THIRD_PLACE_PAIRING: KnockoutPlaceholder = {
  matchNumber: 103,
  placeholderHome: "Loser Match 101",
  placeholderAway: "Loser Match 102",
  datetime: "2026-07-18T21:00:00Z",
};

/**
 * Final — match 104. Winners of the two semi-finals.
 */
export const FINAL_PAIRING: KnockoutPlaceholder = {
  matchNumber: 104,
  placeholderHome: "Winner Match 101",
  placeholderAway: "Winner Match 102",
  datetime: "2026-07-19T21:00:00Z",
};

/**
 * Aggregate of every knockout placeholder (R32 → Final) in match-number order.
 * Convenient for migration scripts and structural assertions.
 */
export const KNOCKOUT_PLACEHOLDERS: KnockoutPlaceholder[] = [
  ...R32_PLACEHOLDERS,
  ...R16_PAIRINGS,
  ...QF_PAIRINGS,
  ...SF_PAIRINGS,
  THIRD_PLACE_PAIRING,
  FINAL_PAIRING,
];
