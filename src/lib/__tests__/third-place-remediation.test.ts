import { describe, expect, it } from "vitest";
import {
  computeKnockoutTeamCorrections,
  diffCorrections,
  type StoredMatchPrediction,
} from "@/lib/third-place-remediation";
import type { BracketMatchInput } from "@/lib/bracket-resolution";

/**
 * These tests exercise the pure remediation transform against the 8
 * third-place Round-of-32 slots. We build 8 totally-ordered groups whose
 * third-placed teams all qualify (key "BCDEFHIL"), so the FIFA Annex C lookup
 * (Annex C row 153) decides the routing. We then assert the transform corrects
 * a stored (wrong) away team on match 74 while leaving scores untouched.
 *
 * Per row 153, match 74 ("Winner Group E vs 3rd Group A/B/C/D/F") routes group
 * D's third-placed team into the slot, so the correct away team is "D3".
 */

type MatchInput = BracketMatchInput & { group?: string | null };

const QUALIFYING_GROUPS = ["B", "C", "D", "E", "F", "H", "I", "L"];

/**
 * The 8 FIFA third-place Round-of-32 matches (host winner + accepted-groups
 * placeholder). Only these slots' placeholders need to be present for the
 * lookup key to size to 8.
 */
const R32_THIRD_PLACE_MATCHES: MatchInput[] = [
  { id: "m74", matchNumber: 74, stage: "ROUND_OF_32", homeTeamId: null, awayTeamId: null, placeholderHome: "Winner Group E", placeholderAway: "3rd Group A/B/C/D/F", group: null },
  { id: "m77", matchNumber: 77, stage: "ROUND_OF_32", homeTeamId: null, awayTeamId: null, placeholderHome: "Winner Group I", placeholderAway: "3rd Group C/D/F/G/H", group: null },
  { id: "m79", matchNumber: 79, stage: "ROUND_OF_32", homeTeamId: null, awayTeamId: null, placeholderHome: "Winner Group A", placeholderAway: "3rd Group C/E/F/H/I", group: null },
  { id: "m80", matchNumber: 80, stage: "ROUND_OF_32", homeTeamId: null, awayTeamId: null, placeholderHome: "Winner Group L", placeholderAway: "3rd Group E/H/I/J/K", group: null },
  { id: "m81", matchNumber: 81, stage: "ROUND_OF_32", homeTeamId: null, awayTeamId: null, placeholderHome: "Winner Group D", placeholderAway: "3rd Group B/E/F/I/J", group: null },
  { id: "m82", matchNumber: 82, stage: "ROUND_OF_32", homeTeamId: null, awayTeamId: null, placeholderHome: "Winner Group G", placeholderAway: "3rd Group A/E/H/I/J", group: null },
  { id: "m85", matchNumber: 85, stage: "ROUND_OF_32", homeTeamId: null, awayTeamId: null, placeholderHome: "Winner Group B", placeholderAway: "3rd Group E/F/G/I/J", group: null },
  { id: "m87", matchNumber: 87, stage: "ROUND_OF_32", homeTeamId: null, awayTeamId: null, placeholderHome: "Winner Group K", placeholderAway: "3rd Group D/E/I/J/L", group: null },
];

/**
 * Build a 4-team group as totally-ordered round-robin predictions where teams
 * finish in `[g1, g2, g3, g4]` order (all 2-0 home wins down the order). The
 * third-placed team is `${g}3`.
 */
function buildGroup(
  group: string,
  startMatchNumber: number
): { matches: MatchInput[]; predictions: StoredMatchPrediction[] } {
  const order: [string, string, string, string] = [`${group}1`, `${group}2`, `${group}3`, `${group}4`];
  const matches: MatchInput[] = [];
  const predictions: StoredMatchPrediction[] = [];
  let n = startMatchNumber;
  for (let i = 0; i < order.length; i++) {
    for (let j = i + 1; j < order.length; j++) {
      const id = `${group}-${order[i]}-${order[j]}`;
      matches.push({
        id,
        matchNumber: n,
        stage: "GROUP",
        homeTeamId: order[i],
        awayTeamId: order[j],
        placeholderHome: null,
        placeholderAway: null,
        group,
      });
      predictions.push({
        matchId: id,
        predictedHomeScore: 2,
        predictedAwayScore: 0,
        predictedHomeTeamId: null,
        predictedAwayTeamId: null,
        predictedAdvancingTeamId: null,
      });
      n++;
    }
  }
  return { matches, predictions };
}

/**
 * Assemble the full fixture: the 8 qualifying groups' catalog + predictions,
 * the 8 third-place R32 matches, and a single stored R32 prediction for m74
 * supplied by the caller.
 */
function buildFixture(m74Prediction: StoredMatchPrediction) {
  let matchNumber = 1;
  const matches: MatchInput[] = [];
  const predictions: StoredMatchPrediction[] = [];
  const teamCodeById = new Map<string, string>();

  for (const g of QUALIFYING_GROUPS) {
    for (const t of [`${g}1`, `${g}2`, `${g}3`, `${g}4`]) teamCodeById.set(t, t);
    const built = buildGroup(g, matchNumber);
    matchNumber += built.matches.length;
    matches.push(...built.matches);
    predictions.push(...built.predictions);
  }

  matches.push(...R32_THIRD_PLACE_MATCHES);
  predictions.push(m74Prediction);

  return { matches, predictions, teamCodeById };
}

describe("computeKnockoutTeamCorrections", () => {
  it("corrects a wrong third-place away team on an R32 match while preserving scores", () => {
    // Stored (buggy) prediction: correct home (E1), WRONG away ("B3"), 2-1 score.
    const r32Prediction: StoredMatchPrediction = {
      matchId: "m74",
      predictedHomeScore: 2,
      predictedAwayScore: 1,
      predictedHomeTeamId: "E1",
      predictedAwayTeamId: "B3",
      predictedAdvancingTeamId: null,
    };
    const { matches, predictions, teamCodeById } = buildFixture(r32Prediction);

    const corrections = computeKnockoutTeamCorrections({ matches, teamCodeById, predictions });
    const m74 = corrections.find((c) => c.matchId === "m74");

    expect(m74).toBeDefined();
    expect(m74!.predictedHomeTeamId).toBe("E1"); // winner side unchanged
    expect(m74!.predictedAwayTeamId).toBe("D3"); // FIFA-correct third place

    const diff = diffCorrections(corrections, predictions);
    const diffM74 = diff.find((c) => c.matchId === "m74");
    expect(diffM74).toBeDefined();
    expect(diffM74!.predictedAwayTeamId).toBe("D3");
    expect(diffM74!.predictedHomeTeamId).toBe("E1");

    // Scores in the source prediction are untouched by the transform.
    expect(r32Prediction.predictedHomeScore).toBe(2);
    expect(r32Prediction.predictedAwayScore).toBe(1);
  });

  it("emits no diff when the stored away team already matches the FIFA routing", () => {
    // Already-correct: away is D3 (matches FIFA Annex C row 153).
    const r32Prediction: StoredMatchPrediction = {
      matchId: "m74",
      predictedHomeScore: 1,
      predictedAwayScore: 0,
      predictedHomeTeamId: "E1",
      predictedAwayTeamId: "D3",
      predictedAdvancingTeamId: null,
    };
    const { matches, predictions, teamCodeById } = buildFixture(r32Prediction);

    const corrections = computeKnockoutTeamCorrections({ matches, teamCodeById, predictions });
    const diff = diffCorrections(corrections, predictions);

    expect(diff.find((c) => c.matchId === "m74")).toBeUndefined();
  });

  it("remaps the advancing team to the new away side when the away team changes", () => {
    // Drawn prediction with the advancing team set to the OLD (wrong) away
    // team B3. After correction the away team is D3, so the advancer follows.
    const r32Prediction: StoredMatchPrediction = {
      matchId: "m74",
      predictedHomeScore: 1,
      predictedAwayScore: 1,
      predictedHomeTeamId: "E1",
      predictedAwayTeamId: "B3",
      predictedAdvancingTeamId: "B3",
    };
    const { matches, predictions, teamCodeById } = buildFixture(r32Prediction);

    const corrections = computeKnockoutTeamCorrections({ matches, teamCodeById, predictions });
    const m74 = corrections.find((c) => c.matchId === "m74")!;

    expect(m74.predictedAwayTeamId).toBe("D3");
    expect(m74.predictedAdvancingTeamId).toBe("D3");

    const diff = diffCorrections(corrections, predictions);
    const diffM74 = diff.find((c) => c.matchId === "m74")!;
    expect(diffM74.predictedAdvancingTeamId).toBe("D3");
  });
});
