import { describe, expect, it } from "vitest";
import {
  buildR32PlaceholderMapping,
  computeGroupStandingsFromScores,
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

describe("computeGroupStandingsFromScores", () => {
  it("orders a 4-team group by points/GD/GF when there are no ties", () => {
    const scores = totallyOrderedGroup("A", ["t1", "t2", "t3", "t4"]);
    const standings = computeGroupStandingsFromScores(scores);
    const a = standings.get("A");
    expect(a).toBeDefined();
    expect(a!.map((s) => s.teamId)).toEqual(["t1", "t2", "t3", "t4"]);
    expect(a![0]).toMatchObject({ teamId: "t1", points: 9, goalDifference: 6, goalsScored: 6 });
    expect(a![3]).toMatchObject({ teamId: "t4", points: 0, goalDifference: -6, goalsScored: 0 });
  });

  it("computes points correctly for wins, draws, and losses", () => {
    const scores: MatchScore[] = [
      rrMatch("A", "t1", "t2", 2, 1),
      rrMatch("A", "t1", "t3", 1, 1),
      rrMatch("A", "t2", "t3", 0, 0),
    ];
    const standings = computeGroupStandingsFromScores(scores);
    const a = standings.get("A")!;
    const byTeam = new Map(a.map((s) => [s.teamId, s]));
    expect(byTeam.get("t1")).toMatchObject({ points: 4, goalDifference: 1, goalsScored: 3 });
    expect(byTeam.get("t2")).toMatchObject({ points: 1, goalDifference: -1, goalsScored: 1 });
    expect(byTeam.get("t3")).toMatchObject({ points: 2, goalDifference: 0, goalsScored: 1 });
  });
});

describe("deriveR32Teams", () => {
  it("returns exactly 32 unique team IDs when given 12 totally-ordered groups and slotCount=8", () => {
    const standings = new Map<string, TeamGroupStats[]>();
    const groups = "ABCDEFGHIJKL".split("");
    for (const g of groups) {
      const ms = totallyOrderedGroup(g, [`${g}1`, `${g}2`, `${g}3`, `${g}4`]);
      const local = computeGroupStandingsFromScores(ms);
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
      { teamId: "A1", points: 9, goalDifference: 6, goalsScored: 6 },
      { teamId: "A2", points: 6, goalDifference: 2, goalsScored: 4 },
      { teamId: "A3", points: 3, goalDifference: -2, goalsScored: 2 },
      { teamId: "A4", points: 0, goalDifference: -6, goalsScored: 0 },
    ]);
    standings.set("B", [
      { teamId: "B1", points: 9, goalDifference: 6, goalsScored: 6 },
      { teamId: "B2", points: 6, goalDifference: 2, goalsScored: 4 },
      { teamId: "B3", points: 3, goalDifference: -2, goalsScored: 2 },
      { teamId: "B4", points: 0, goalDifference: -6, goalsScored: 0 },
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
      { teamId: "A1", points: 9, goalDifference: 6, goalsScored: 6 },
      { teamId: "A2", points: 6, goalDifference: 2, goalsScored: 4 },
      { teamId: "A3", points: 3, goalDifference: -2, goalsScored: 2 },
      { teamId: "A4", points: 0, goalDifference: -6, goalsScored: 0 },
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
 * Skip-marked tests pinning the expected behaviour for Phases 2–4.
 *
 * Each `it.skip(...)` documents an invariant we know is currently broken or
 * non-deterministic. Phase 3 and Phase 4 will un-skip these as they land.
 */
describe("[phase 3] FIFA tiebreakers — to be implemented", () => {
  it.skip("breaks a 2-way tie on overall stats using head-to-head goal difference", () => {
    // Phase 3: sortStandingsWithTiebreakers should resolve overall ties via
    // FIFA Annex 8 head-to-head before falling back to team code.
  });

  it.skip("breaks a 3-way 'rock-paper-scissors' tie using deterministic team-code fallback", () => {
    // A beats B, B beats C, C beats A all 1-0; overall and H2H stats are
    // identical for all three teams — fallback is alphabetical team code.
  });

  it.skip("breaks a 4-way tie (all matches 0-0) deterministically by team code", () => {
    // All four teams have identical {points, GD, GF, GA}. Result must be the
    // alphabetical team-code order, not insertion order.
  });

  it.skip("selects a deterministic 8-of-12 set when the 8/9 boundary is tied", () => {
    // getQualifyingThirdPlaceGroups currently inherits the unstable sort and
    // can select different groups across runs.
  });
});

describe("[phase 4] R32 derivation and tie-tolerant scoring — to be implemented", () => {
  it.skip("deriveR32Teams produces exactly 32 teams when called via countThirdPlaceSlotsFromMatches", () => {
    // Today, deriveR32Teams is called without a slot count from
    // advancement-scoring and use-wizard-state, returning all 12 thirds (36
    // teams). Phase 4 plumbs the slot count through both call sites.
  });

  it.skip("group-position scoring credits a prediction whose stats tuple matches the actual placeholder", () => {
    // Tie-tolerant scoring: if A and B are genuinely tied, predicting (B, A)
    // should score the same as predicting (A, B).
  });

  it.skip("assignThirdPlaceToSlots is stable across permutations of input order", () => {
    // The current backtracker depends on input order; Phase 4 makes the
    // assignment canonical (FIFA lookup or a stable algorithm).
  });
});
