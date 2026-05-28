/**
 * FIFA Annex C — 495 official combinations of qualifying third-placed groups.
 *
 * Key: alphabetically-sorted concatenation of the 8 qualifying group letters
 *   (e.g., `"ABCDEFGH"` or `"ABCEFGHI"`).
 * Value: object mapping each FIFA-defined R32 third-place slot placeholder
 *   string (e.g. `"3rd Group A/B/C/D/F"`) to the group letter assigned to that
 *   slot (e.g. `"B"`).
 *
 * Example shape:
 *
 *   ```ts
 *   FIFA_2026_THIRD_PLACE_LOOKUP.set("ABCDEFGH", {
 *     "3rd Group A/B/C/D/F": "A",
 *     "3rd Group C/D/F/G/H": "C",
 *     "3rd Group C/E/F/H/I": "F",
 *     "3rd Group E/H/I/J/K": "H",
 *     "3rd Group A/E/H/I/J": "E",
 *     "3rd Group B/E/F/I/J": "B",
 *     "3rd Group E/F/G/I/J": "G",
 *     "3rd Group D/E/I/J/L": "D",
 *   });
 *   ```
 *
 * As of the 2026 World Cup, FIFA has published the full table in Annex C of
 * the tournament regulations. This file scaffolds the lookup but the full
 * 495 entries have NOT been transcribed yet — they MUST be sourced verbatim
 * from the FIFA regulations PDF before populating this map. Until populated,
 * `assignThirdPlaceToSlots` in `src/lib/prediction-utils.ts` falls back to a
 * deterministic backtracking algorithm. The algorithm produces a valid
 * assignment but may not match FIFA's choice when multiple valid assignments
 * exist.
 *
 * TODO: populate from FIFA Annex C (see
 *   https://www.fifa.com/en/tournaments/mens/worldcup/canadamexicousa2026
 *   for the latest tournament regulations).
 */
export const FIFA_2026_THIRD_PLACE_LOOKUP: Map<string, Record<string, string>> = new Map();
