import { describe, expect, it } from "vitest";
import {
  assignThirdPlaceToSlots,
  buildR32PlaceholderMapping,
  computeGroupStandingsFromScores,
  countThirdPlaceSlotsFromMatches,
  deriveR32Teams,
  type MatchScore,
  type TeamGroupStats,
} from "@/lib/prediction-utils";
import {
  evaluateGroupPositionUpdates,
  type GroupPositionPredictionRow,
} from "@/lib/scoring/group-scoring";
import {
  evaluateAdvancementUpdates,
  type AdvancementPredictionRow,
} from "@/lib/scoring/advancement-scoring";
import { FIFA_2026_THIRD_PLACE_LOOKUP } from "@/lib/data/fifa-third-place-slots-2026";
import { R32_PLACEHOLDERS } from "../../../prisma/data/knockout-layout";

/**
 * Helpers to build round-robin group fixtures concisely.
 */
function rrMatch(group: string, home: string, away: string, hs: number, as: number): MatchScore {
  return {
    matchId: `${group}-${home}-${away}`,
    homeTeamId: home,
    awayTeamId: away,
    homeScore: hs,
    awayScore: as,
    group,
  };
}

/**
 * Build a 4-team round-robin group where the i-th team in `teams` wins all of
 * its remaining matches against teams j > i. Produces a totally-ordered group
 * (no ties).
 */
function totallyOrderedGroup(group: string, teams: [string, string, string, string]): MatchScore[] {
  const ms: MatchScore[] = [];
  for (let i = 0; i < teams.length; i++) {
    for (let j = i + 1; j < teams.length; j++) {
      ms.push(rrMatch(group, teams[i], teams[j], 2, 0));
    }
  }
  return ms;
}

/**
 * Build a `teamCodeById` map where each team's code equals its id (so the
 * deterministic alphabetical fallback sorts on the test-supplied id).
 */
function identityCodes(...ids: string[]): Map<string, string> {
  return new Map(ids.map((id) => [id, id]));
}

describe("computeGroupStandingsFromScores", () => {
  it("orders a 4-team group by points/GD/GF when there are no ties", () => {
    const scores = totallyOrderedGroup("A", ["t1", "t2", "t3", "t4"]);
    const standings = computeGroupStandingsFromScores(scores, identityCodes("t1", "t2", "t3", "t4"));
    const a = standings.get("A");
    expect(a).toBeDefined();
    expect(a!.map((s) => s.teamId)).toEqual(["t1", "t2", "t3", "t4"]);
    expect(a![0]).toMatchObject({
      teamId: "t1",
      teamCode: "t1",
      points: 9,
      goalDifference: 6,
      goalsScored: 6,
      goalsAgainst: 0,
    });
    expect(a![3]).toMatchObject({
      teamId: "t4",
      teamCode: "t4",
      points: 0,
      goalDifference: -6,
      goalsScored: 0,
      goalsAgainst: 6,
    });
  });

  it("computes points correctly for wins, draws, and losses", () => {
    const scores: MatchScore[] = [
      rrMatch("A", "t1", "t2", 2, 1),
      rrMatch("A", "t1", "t3", 1, 1),
      rrMatch("A", "t2", "t3", 0, 0),
    ];
    const standings = computeGroupStandingsFromScores(scores, identityCodes("t1", "t2", "t3"));
    const a = standings.get("A")!;
    const byTeam = new Map(a.map((s) => [s.teamId, s]));
    expect(byTeam.get("t1")).toMatchObject({ points: 4, goalDifference: 1, goalsScored: 3, goalsAgainst: 2 });
    expect(byTeam.get("t2")).toMatchObject({ points: 1, goalDifference: -1, goalsScored: 1, goalsAgainst: 2 });
    expect(byTeam.get("t3")).toMatchObject({ points: 2, goalDifference: 0, goalsScored: 1, goalsAgainst: 1 });
  });
});

describe("deriveR32Teams", () => {
  it("returns exactly 32 unique team IDs when given 12 totally-ordered groups and slotCount=8", () => {
    const standings = new Map<string, TeamGroupStats[]>();
    const groups = "ABCDEFGHIJKL".split("");
    for (const g of groups) {
      const ms = totallyOrderedGroup(g, [`${g}1`, `${g}2`, `${g}3`, `${g}4`]);
      const local = computeGroupStandingsFromScores(
        ms,
        identityCodes(`${g}1`, `${g}2`, `${g}3`, `${g}4`)
      );
      standings.set(g, local.get(g)!);
    }

    const r32 = deriveR32Teams(standings, 8);
    expect(r32).toHaveLength(32);
    expect(new Set(r32).size).toBe(32);

    // Every group's winner and runner-up are present.
    for (const g of groups) {
      expect(r32).toContain(`${g}1`);
      expect(r32).toContain(`${g}2`);
    }
  });
});

describe("buildR32PlaceholderMapping", () => {
  it("maps Winner / Runner-up placeholders for a simple case", () => {
    const standings = new Map<string, TeamGroupStats[]>();
    standings.set("A", [
      { teamId: "A1", teamCode: "A1", points: 9, goalDifference: 6, goalsScored: 6, goalsAgainst: 0 },
      { teamId: "A2", teamCode: "A2", points: 6, goalDifference: 2, goalsScored: 4, goalsAgainst: 2 },
      { teamId: "A3", teamCode: "A3", points: 3, goalDifference: -2, goalsScored: 2, goalsAgainst: 4 },
      { teamId: "A4", teamCode: "A4", points: 0, goalDifference: -6, goalsScored: 0, goalsAgainst: 6 },
    ]);
    standings.set("B", [
      { teamId: "B1", teamCode: "B1", points: 9, goalDifference: 6, goalsScored: 6, goalsAgainst: 0 },
      { teamId: "B2", teamCode: "B2", points: 6, goalDifference: 2, goalsScored: 4, goalsAgainst: 2 },
      { teamId: "B3", teamCode: "B3", points: 3, goalDifference: -2, goalsScored: 2, goalsAgainst: 4 },
      { teamId: "B4", teamCode: "B4", points: 0, goalDifference: -6, goalsScored: 0, goalsAgainst: 6 },
    ]);

    const mapping = buildR32PlaceholderMapping(standings, [
      { placeholderHome: "Runner-up Group A", placeholderAway: "Runner-up Group B" },
    ]);

    expect(mapping.get("Winner Group A")).toBe("A1");
    expect(mapping.get("Runner-up Group A")).toBe("A2");
    expect(mapping.get("Winner Group B")).toBe("B1");
    expect(mapping.get("Runner-up Group B")).toBe("B2");
  });
});

describe("evaluateGroupPositionUpdates", () => {
  function buildStandings(): Map<string, TeamGroupStats[]> {
    const standings = new Map<string, TeamGroupStats[]>();
    standings.set("A", [
      { teamId: "A1", teamCode: "A1", points: 9, goalDifference: 6, goalsScored: 6, goalsAgainst: 0 },
      { teamId: "A2", teamCode: "A2", points: 6, goalDifference: 2, goalsScored: 4, goalsAgainst: 2 },
      { teamId: "A3", teamCode: "A3", points: 3, goalDifference: -2, goalsScored: 2, goalsAgainst: 4 },
      { teamId: "A4", teamCode: "A4", points: 0, goalDifference: -6, goalsScored: 0, goalsAgainst: 6 },
    ]);
    return standings;
  }

  it("awards points for each correctly-placed team and emits a diff only when points change", () => {
    const standings = buildStandings();
    const completed = new Set(["A"]);

    const predictions: GroupPositionPredictionRow[] = [
      {
        id: "p-all-correct",
        group: "A",
        firstPlaceTeamId: "A1",
        secondPlaceTeamId: "A2",
        thirdPlaceTeamId: "A3",
        fourthPlaceTeamId: "A4",
        pointsEarned: 0,
      },
      {
        id: "p-half-correct",
        group: "A",
        firstPlaceTeamId: "A1",
        secondPlaceTeamId: "A2",
        thirdPlaceTeamId: "A4",
        fourthPlaceTeamId: "A3",
        pointsEarned: 0,
      },
      {
        id: "p-already-up-to-date",
        group: "A",
        firstPlaceTeamId: "A1",
        secondPlaceTeamId: "A2",
        thirdPlaceTeamId: "A3",
        fourthPlaceTeamId: "A4",
        pointsEarned: 8,
      },
    ];

    const updates = evaluateGroupPositionUpdates(standings, completed, predictions, 2);
    const byId = new Map(updates.map((u) => [u.id, u.pointsEarned]));

    expect(byId.get("p-all-correct")).toBe(8);
    expect(byId.get("p-half-correct")).toBe(4);
    expect(byId.has("p-already-up-to-date")).toBe(false);
  });

  it("ignores groups that are not in the completedGroups set", () => {
    const standings = buildStandings();
    const completed = new Set<string>();

    const predictions: GroupPositionPredictionRow[] = [
      {
        id: "p1",
        group: "A",
        firstPlaceTeamId: "A1",
        secondPlaceTeamId: "A2",
        thirdPlaceTeamId: "A3",
        fourthPlaceTeamId: "A4",
        pointsEarned: 0,
      },
    ];

    const updates = evaluateGroupPositionUpdates(standings, completed, predictions, 2);
    expect(updates).toEqual([]);
  });

  it("returns an empty diff when pointsPerCorrect is zero", () => {
    const standings = buildStandings();
    const completed = new Set(["A"]);
    const predictions: GroupPositionPredictionRow[] = [
      {
        id: "p1",
        group: "A",
        firstPlaceTeamId: "A1",
        secondPlaceTeamId: "A2",
        thirdPlaceTeamId: "A3",
        fourthPlaceTeamId: "A4",
        pointsEarned: 0,
      },
    ];
    expect(evaluateGroupPositionUpdates(standings, completed, predictions, 0)).toEqual([]);
  });
});

describe("evaluateAdvancementUpdates", () => {
  it("awards stage-specific points when a predicted team has advanced", () => {
    const advanced = new Map<string, Set<string>>([
      ["ROUND_OF_32", new Set(["t1", "t2"])],
      ["ROUND_OF_16", new Set(["t1"])],
    ]);
    const rules = new Map<string, number>([
      ["ADVANCEMENT_ROUND_OF_32", 1],
      ["ADVANCEMENT_ROUND_OF_16", 2],
    ]);
    const predictions: AdvancementPredictionRow[] = [
      { id: "a1", stage: "ROUND_OF_32", teamId: "t1", pointsEarned: 0 },
      { id: "a2", stage: "ROUND_OF_32", teamId: "t9", pointsEarned: 0 },
      { id: "a3", stage: "ROUND_OF_16", teamId: "t1", pointsEarned: 0 },
      { id: "a4", stage: "ROUND_OF_16", teamId: "t2", pointsEarned: 5 },
    ];

    const updates = evaluateAdvancementUpdates(advanced, predictions, rules);
    const byId = new Map(updates.map((u) => [u.id, u.pointsEarned]));

    // a1 → t1 advanced in R32, awarded 1 point (was 0 → updated)
    expect(byId.get("a1")).toBe(1);
    // a2 → t9 didn't advance and was already at 0; no diff emitted
    expect(byId.has("a2")).toBe(false);
    // a3 → t1 advanced in R16, awarded 2 points (was 0 → updated)
    expect(byId.get("a3")).toBe(2);
    // a4 → t2 didn't advance to R16 but was previously credited 5 points; clear it
    expect(byId.get("a4")).toBe(0);
  });

  it("clears points when a previously-correct prediction is no longer matched", () => {
    const advanced = new Map<string, Set<string>>([["ROUND_OF_32", new Set(["t2"])]]);
    const rules = new Map<string, number>([["ADVANCEMENT_ROUND_OF_32", 1]]);
    const predictions: AdvancementPredictionRow[] = [
      { id: "a1", stage: "ROUND_OF_32", teamId: "t1", pointsEarned: 1 },
    ];
    const updates = evaluateAdvancementUpdates(advanced, predictions, rules);
    expect(updates).toEqual([{ id: "a1", pointsEarned: 0 }]);
  });

  it("returns an empty diff when nothing has changed", () => {
    const advanced = new Map<string, Set<string>>([["ROUND_OF_32", new Set(["t1"])]]);
    const rules = new Map<string, number>([["ADVANCEMENT_ROUND_OF_32", 3]]);
    const predictions: AdvancementPredictionRow[] = [
      { id: "a1", stage: "ROUND_OF_32", teamId: "t1", pointsEarned: 3 },
    ];
    expect(evaluateAdvancementUpdates(advanced, predictions, rules)).toEqual([]);
  });
});

/**
 * Phase 3 tests: FIFA Annex 8 tiebreakers.
 *
 * Each test pins down a specific case from the FIFA tiebreaker chain. The
 * 8/9-boundary test is left in [phase 4] because it depends on the slot-count
 * plumbing that Phase 4 adds.
 */
describe("[phase 3] FIFA tiebreakers", () => {
  it("breaks a 2-way tie on overall stats using head-to-head goal difference", () => {
    // Two-team true-tie scenario: AAA and BBB are tied on overall (same pts,
    // GD, GF), but AAA beat BBB head-to-head.
    //
    // AAA: W vs BBB (2-0), L vs CCC (0-1), W vs DDD (3-1)  → 6 pts, GF 5 GA 2, GD +3
    // BBB: L vs AAA (0-2), W vs CCC (2-0), W vs DDD (3-0)  → 6 pts, GF 5 GA 2, GD +3
    // CCC: W vs AAA (1-0), L vs BBB (0-2), L vs DDD (0-1) → 3 pts, GF 1 GA 3
    // DDD: L vs AAA (1-3), L vs BBB (0-3), W vs CCC (1-0) → 3 pts, GF 2 GA 6
    const scores: MatchScore[] = [
      rrMatch("A", "AAA", "BBB", 2, 0),
      rrMatch("A", "CCC", "AAA", 1, 0),
      rrMatch("A", "AAA", "DDD", 3, 1),
      rrMatch("A", "BBB", "CCC", 2, 0),
      rrMatch("A", "BBB", "DDD", 3, 0),
      rrMatch("A", "DDD", "CCC", 1, 0),
    ];
    const codes = identityCodes("AAA", "BBB", "CCC", "DDD");
    const a = computeGroupStandingsFromScores(scores, codes).get("A")!;

    // AAA and BBB tied on overall; H2H GD favours AAA (won 2-0 head-to-head).
    expect(a.map((s) => s.teamId)).toEqual(["AAA", "BBB", "CCC", "DDD"]);
    expect(a[0]).toMatchObject({ points: 6, goalDifference: 3 });
    expect(a[1]).toMatchObject({ points: 6, goalDifference: 3 });
  });

  it("breaks a 3-way 'rock-paper-scissors' tie using deterministic team-code fallback", () => {
    // Rock-paper-scissors: AAA beats BBB, BBB beats CCC, CCC beats AAA, all
    // 1-0. Each team also beats DDD 1-0. Overall stats are identical for
    // AAA, BBB, CCC; H2H stats among the three are also identical (1W/1L,
    // 1 GF / 1 GA each). The recursive H2H sees the same tied set and falls
    // back to alphabetical team code → AAA, BBB, CCC.
    const scores: MatchScore[] = [
      rrMatch("A", "AAA", "BBB", 1, 0),
      rrMatch("A", "BBB", "CCC", 1, 0),
      rrMatch("A", "CCC", "AAA", 1, 0),
      rrMatch("A", "AAA", "DDD", 1, 0),
      rrMatch("A", "BBB", "DDD", 1, 0),
      rrMatch("A", "CCC", "DDD", 1, 0),
    ];
    const codes = identityCodes("AAA", "BBB", "CCC", "DDD");
    const a = computeGroupStandingsFromScores(scores, codes).get("A")!;

    expect(a.map((s) => s.teamId)).toEqual(["AAA", "BBB", "CCC", "DDD"]);
    // The top three are all on 6 points with GD 0 (1-1) and 2 GF / 1 GA.
    expect(a[0].points).toBe(6);
    expect(a[1].points).toBe(6);
    expect(a[2].points).toBe(6);
  });

  it("breaks a 4-way tie (all matches 0-0) deterministically by team code", () => {
    // All 6 matches drawn 0-0. Every team has identical {points: 3, GD: 0,
    // GF: 0, GA: 0}. H2H sub-stats are also identical for the full 4-team
    // set, so the termination guard fires and we fall back to alphabetical
    // team code.
    const scores: MatchScore[] = [
      rrMatch("A", "DOG", "CAT", 0, 0),
      rrMatch("A", "BAT", "ANT", 0, 0),
      rrMatch("A", "DOG", "BAT", 0, 0),
      rrMatch("A", "CAT", "ANT", 0, 0),
      rrMatch("A", "DOG", "ANT", 0, 0),
      rrMatch("A", "CAT", "BAT", 0, 0),
    ];
    const codes = identityCodes("ANT", "BAT", "CAT", "DOG");
    const a = computeGroupStandingsFromScores(scores, codes).get("A")!;

    expect(a.map((s) => s.teamId)).toEqual(["ANT", "BAT", "CAT", "DOG"]);
    for (const s of a) {
      expect(s).toMatchObject({ points: 3, goalDifference: 0, goalsScored: 0, goalsAgainst: 0 });
    }
  });

  it("returns the same standings on every call for the same input", () => {
    // Determinism check: the rock-paper-scissors group should produce the
    // same ordering on repeated calls (no run-to-run drift).
    const scores: MatchScore[] = [
      rrMatch("A", "AAA", "BBB", 1, 0),
      rrMatch("A", "BBB", "CCC", 1, 0),
      rrMatch("A", "CCC", "AAA", 1, 0),
      rrMatch("A", "AAA", "DDD", 1, 0),
      rrMatch("A", "BBB", "DDD", 1, 0),
      rrMatch("A", "CCC", "DDD", 1, 0),
    ];
    const codes = identityCodes("AAA", "BBB", "CCC", "DDD");
    const first = computeGroupStandingsFromScores(scores, codes).get("A")!.map((s) => s.teamId);
    for (let i = 0; i < 10; i++) {
      const next = computeGroupStandingsFromScores(scores, codes).get("A")!.map((s) => s.teamId);
      expect(next).toEqual(first);
    }
  });
});

describe("[phase 4] countThirdPlaceSlotsFromMatches", () => {
  it("counts both home and away third-place placeholders", () => {
    const matches = [
      { placeholderHome: "Winner Group A", placeholderAway: "3rd Group A/B/C/D/F" },
      { placeholderHome: "3rd Group C/D/F/G/H", placeholderAway: "Runner-up Group F" },
      { placeholderHome: null, placeholderAway: null },
    ];
    expect(countThirdPlaceSlotsFromMatches(matches)).toBe(2);
  });

  it("returns 8 when given the FIFA 2026 R32 layout", () => {
    expect(countThirdPlaceSlotsFromMatches(R32_PLACEHOLDERS)).toBe(8);
  });
});

describe("[phase 4] deriveR32Teams produces exactly 32 teams", () => {
  /**
   * Build 12 totally-ordered groups (no ties), call
   * `countThirdPlaceSlotsFromMatches` against the real FIFA 2026 R32 layout
   * to derive the slot count, and verify the resulting `deriveR32Teams`
   * output is exactly 32 unique team IDs (vs the pre-Phase-4 36).
   */
  it("returns 32 unique teams when slotCount is derived from the FIFA R32 layout", () => {
    const standings = new Map<string, TeamGroupStats[]>();
    const groups = "ABCDEFGHIJKL".split("");
    for (let idx = 0; idx < groups.length; idx++) {
      const g = groups[idx];
      // Make each group's third-placed team distinguishable from every
      // other group's so there's no boundary tie.
      const ms: MatchScore[] = [
        rrMatch(g, `${g}1`, `${g}2`, 2, 0),
        rrMatch(g, `${g}1`, `${g}3`, 2, 0),
        rrMatch(g, `${g}1`, `${g}4`, 2, 0),
        rrMatch(g, `${g}2`, `${g}3`, 2, 0),
        rrMatch(g, `${g}2`, `${g}4`, 2, 0),
        // Vary the 3rd-team's GF so cross-group thirds are totally ordered.
        rrMatch(g, `${g}3`, `${g}4`, idx + 1, 0),
      ];
      const local = computeGroupStandingsFromScores(
        ms,
        identityCodes(`${g}1`, `${g}2`, `${g}3`, `${g}4`)
      );
      standings.set(g, local.get(g)!);
    }

    const slotCount = countThirdPlaceSlotsFromMatches(R32_PLACEHOLDERS);
    expect(slotCount).toBe(8);

    const r32 = deriveR32Teams(standings, slotCount);
    expect(r32).toHaveLength(32);
    expect(new Set(r32).size).toBe(32);
  });
});

describe("[phase 4] tie-tolerant group-position scoring", () => {
  /**
   * Two teams genuinely tied on (points, GD, GF, GA). The tiebreaker chain
   * deterministically places one ahead of the other, but a user who
   * predicts the opposite ordering should still be credited for both
   * positions.
   */
  function buildTiedTopTwoStandings(): Map<string, TeamGroupStats[]> {
    const standings = new Map<string, TeamGroupStats[]>();
    standings.set("A", [
      // A1 and A2 have identical stats tuples — truly tied.
      { teamId: "A1", teamCode: "A1", points: 6, goalDifference: 2, goalsScored: 4, goalsAgainst: 2 },
      { teamId: "A2", teamCode: "A2", points: 6, goalDifference: 2, goalsScored: 4, goalsAgainst: 2 },
      { teamId: "A3", teamCode: "A3", points: 3, goalDifference: -2, goalsScored: 2, goalsAgainst: 4 },
      { teamId: "A4", teamCode: "A4", points: 0, goalDifference: -6, goalsScored: 0, goalsAgainst: 6 },
    ]);
    return standings;
  }

  it("credits both permutations of two truly-tied teams equally", () => {
    const standings = buildTiedTopTwoStandings();
    const completed = new Set(["A"]);

    const predictions: GroupPositionPredictionRow[] = [
      {
        id: "p-a1-a2",
        group: "A",
        firstPlaceTeamId: "A1",
        secondPlaceTeamId: "A2",
        thirdPlaceTeamId: "A3",
        fourthPlaceTeamId: "A4",
        pointsEarned: 0,
      },
      {
        id: "p-a2-a1",
        group: "A",
        firstPlaceTeamId: "A2",
        secondPlaceTeamId: "A1",
        thirdPlaceTeamId: "A3",
        fourthPlaceTeamId: "A4",
        pointsEarned: 0,
      },
    ];

    const updates = evaluateGroupPositionUpdates(standings, completed, predictions, 2);
    const byId = new Map(updates.map((u) => [u.id, u.pointsEarned]));

    // Both permutations should score 4 correct positions × 2 points = 8.
    expect(byId.get("p-a1-a2")).toBe(8);
    expect(byId.get("p-a2-a1")).toBe(8);
  });

  it("does not credit a prediction whose stats tuple differs from the actual position", () => {
    const standings = buildTiedTopTwoStandings();
    const completed = new Set(["A"]);

    // Predicting A3 in 1st place — A3's stats are NOT equal to position 0's
    // stats, so it shouldn't be credited.
    const predictions: GroupPositionPredictionRow[] = [
      {
        id: "p-wrong",
        group: "A",
        firstPlaceTeamId: "A3",
        secondPlaceTeamId: "A1",
        thirdPlaceTeamId: "A2",
        fourthPlaceTeamId: "A4",
        pointsEarned: 0,
      },
    ];

    const updates = evaluateGroupPositionUpdates(standings, completed, predictions, 2);
    const byId = new Map(updates.map((u) => [u.id, u.pointsEarned]));

    // Only A4 lands in its correct stats slot. A1 was predicted at pos 1,
    // and the actual pos-1 team's stats tuple matches A1's, so A1 IS
    // credited (tie-tolerant). A2 at pos 2 has a different tuple from
    // pos-2's actual team (A3 has a different tuple again). Final count: 2.
    expect(byId.get("p-wrong")).toBe(4);
  });
});

describe("[phase 4] assignThirdPlaceToSlots determinism", () => {
  // FIFA-correct R32 third-place slot definitions (5 groups each).
  const slots = [
    { placeholder: "3rd Group A/B/C/D/F", acceptedGroups: ["A", "B", "C", "D", "F"] },
    { placeholder: "3rd Group C/D/F/G/H", acceptedGroups: ["C", "D", "F", "G", "H"] },
    { placeholder: "3rd Group C/E/F/H/I", acceptedGroups: ["C", "E", "F", "H", "I"] },
    { placeholder: "3rd Group E/H/I/J/K", acceptedGroups: ["E", "H", "I", "J", "K"] },
    { placeholder: "3rd Group A/E/H/I/J", acceptedGroups: ["A", "E", "H", "I", "J"] },
    { placeholder: "3rd Group B/E/F/I/J", acceptedGroups: ["B", "E", "F", "I", "J"] },
    { placeholder: "3rd Group E/F/G/I/J", acceptedGroups: ["E", "F", "G", "I", "J"] },
    { placeholder: "3rd Group D/E/I/J/L", acceptedGroups: ["D", "E", "I", "J", "L"] },
  ];
  const qualifyingGroups = ["A", "B", "C", "D", "E", "F", "G", "H"];

  function shuffle<T>(array: T[], seed: number): T[] {
    // Linear congruential generator for reproducibility.
    let s = seed;
    const rng = () => {
      s = (s * 1664525 + 1013904223) % 2 ** 32;
      return s / 2 ** 32;
    };
    const out = [...array];
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }

  it("falls back to the deterministic algorithm when the key is not in the FIFA lookup", () => {
    // The FIFA Annex C lookup only contains keys for the 8-of-12 qualifying
    // combinations (8-letter keys). A shorter custom set with its own slots
    // has no entry, so it exercises the deterministic backtracking fallback.
    const customSlots = [
      { placeholder: "3rd Group A/B/C/D/F", acceptedGroups: ["A", "B", "C", "D", "F"] },
      { placeholder: "3rd Group C/D/F/G/H", acceptedGroups: ["C", "D", "F", "G", "H"] },
      { placeholder: "3rd Group B/E/F/I/J", acceptedGroups: ["B", "E", "F", "I", "J"] },
      { placeholder: "3rd Group D/E/I/J/L", acceptedGroups: ["D", "E", "I", "J", "L"] },
    ];
    const customGroups = ["A", "B", "C", "D"];
    expect(FIFA_2026_THIRD_PLACE_LOOKUP.has("ABCD")).toBe(false);
    const result = assignThirdPlaceToSlots(customGroups, customSlots);
    expect(result.size).toBe(4);
    // Every assigned group must come from the qualifying set.
    for (const g of result.values()) {
      expect(customGroups).toContain(g);
    }
  });

  it("is deterministic for the same input across 10 random permutations", () => {
    // For a fixed input order, the algorithm produces a fixed output.
    // Permuting the input changes which valid assignment is found first
    // (the algorithm is greedy, not canonical), but each fixed permutation
    // must itself be reproducible.
    for (let seed = 1; seed <= 10; seed++) {
      const shuffled = shuffle(qualifyingGroups, seed);
      const a = assignThirdPlaceToSlots(shuffled, slots);
      const b = assignThirdPlaceToSlots(shuffled, slots);
      expect([...a.entries()]).toEqual([...b.entries()]);
    }
  });

  it("uses the FIFA lookup when an entry exists for the qualifying-groups key", () => {
    // Temporarily override one real entry with a known mapping. The lookup is
    // keyed by the alphabetically-sorted concatenation of qualifying letters;
    // for ["A", "B", "C", "D", "E", "F", "G", "H"] that's "ABCDEFGH". We
    // save/restore the original (now a real Annex C entry) so this test
    // doesn't clobber it for other tests.
    const lookupKey = "ABCDEFGH";
    const original = FIFA_2026_THIRD_PLACE_LOOKUP.get(lookupKey);
    const fakeMapping: Record<string, string> = {
      "3rd Group A/B/C/D/F": "B",
      "3rd Group C/D/F/G/H": "C",
      "3rd Group C/E/F/H/I": "F",
      "3rd Group E/H/I/J/K": "H",
      "3rd Group A/E/H/I/J": "E",
      "3rd Group B/E/F/I/J": "A",
      "3rd Group E/F/G/I/J": "G",
      "3rd Group D/E/I/J/L": "D",
    };
    FIFA_2026_THIRD_PLACE_LOOKUP.set(lookupKey, fakeMapping);
    try {
      const result = assignThirdPlaceToSlots(qualifyingGroups, slots);
      expect(result.get("3rd Group A/B/C/D/F")).toBe("B");
      expect(result.get("3rd Group C/D/F/G/H")).toBe("C");
      expect(result.get("3rd Group B/E/F/I/J")).toBe("A");
      expect(result.size).toBe(8);

      // Determinism: the lookup hit should be stable regardless of input
      // order (the lookup key is sorted before lookup).
      const reordered = ["H", "G", "F", "E", "D", "C", "B", "A"];
      const reorderedResult = assignThirdPlaceToSlots(reordered, slots);
      expect([...reorderedResult.entries()]).toEqual([...result.entries()]);
    } finally {
      if (original) {
        FIFA_2026_THIRD_PLACE_LOOKUP.set(lookupKey, original);
      } else {
        FIFA_2026_THIRD_PLACE_LOOKUP.delete(lookupKey);
      }
    }
  });
});

describe("[fifa annex c] FIFA_2026_THIRD_PLACE_LOOKUP integrity", () => {
  // Accepted groups per R32 third-place placeholder (the 5 groups listed in
  // each slot string).
  const PLACEHOLDER_ACCEPTED_GROUPS: Record<string, string[]> = {
    "3rd Group C/E/F/H/I": ["C", "E", "F", "H", "I"],
    "3rd Group E/F/G/I/J": ["E", "F", "G", "I", "J"],
    "3rd Group B/E/F/I/J": ["B", "E", "F", "I", "J"],
    "3rd Group A/B/C/D/F": ["A", "B", "C", "D", "F"],
    "3rd Group A/E/H/I/J": ["A", "E", "H", "I", "J"],
    "3rd Group C/D/F/G/H": ["C", "D", "F", "G", "H"],
    "3rd Group D/E/I/J/L": ["D", "E", "I", "J", "L"],
    "3rd Group E/H/I/J/K": ["E", "H", "I", "J", "K"],
  };

  it("contains all 495 FIFA Annex C combinations", () => {
    expect(FIFA_2026_THIRD_PLACE_LOOKUP.size).toBe(495);
  });

  it("every entry assigns 8 slots, each from its placeholder's accepted groups, and the assigned letters equal the key", () => {
    for (const [key, mapping] of FIFA_2026_THIRD_PLACE_LOOKUP.entries()) {
      const placeholders = Object.keys(mapping);
      expect(placeholders).toHaveLength(8);

      const assignedLetters: string[] = [];
      for (const [placeholder, group] of Object.entries(mapping)) {
        const accepted = PLACEHOLDER_ACCEPTED_GROUPS[placeholder];
        expect(accepted, `unknown placeholder "${placeholder}" in key ${key}`).toBeDefined();
        expect(accepted).toContain(group);
        assignedLetters.push(group);
      }

      // The 8 assigned group letters are exactly the key's letters.
      expect([...assignedLetters].sort().join("")).toBe(key);
    }
  });

  it("decodes the BCDEFHIL combination to FIFA's published assignment (Annex C row 153)", () => {
    // Regression for the reported disagreement. Groups {B,C,D,E,F,H,I,L}
    // qualify their third-placed teams. The FIFA-correct routing is:
    const expected: Record<string, string> = {
      "3rd Group A/B/C/D/F": "D", // Winner E hosts 3rd D
      "3rd Group C/D/F/G/H": "F", // Winner I hosts 3rd F
      "3rd Group C/E/F/H/I": "C", // Winner A hosts 3rd C
      "3rd Group E/H/I/J/K": "I", // Winner L hosts 3rd I
      "3rd Group B/E/F/I/J": "B", // Winner D hosts 3rd B
      "3rd Group A/E/H/I/J": "H", // Winner G hosts 3rd H
      "3rd Group E/F/G/I/J": "E", // Winner B hosts 3rd E
      "3rd Group D/E/I/J/L": "L", // Winner K hosts 3rd L
    };
    expect(FIFA_2026_THIRD_PLACE_LOOKUP.get("BCDEFHIL")).toEqual(expected);
  });
});
