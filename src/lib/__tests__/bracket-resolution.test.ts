import { describe, expect, it } from "vitest";

import {
  resolveKnockoutTeam,
  type BracketMatchInput,
  type ScoreEntry,
} from "../bracket-resolution";

// ─── Synthetic fixture builders ────────────────────────────────────────────

/**
 * Minimal post-fix-layout fixture: two R32 matches feeding one R16 match. The
 * R32 placeholder strings match a slice of the FIFA Annex C wiring (M73, M75,
 * R16 M90 = Winner 73 vs Winner 75). Team ids are synthetic but stable.
 */
function makeFixture() {
  const matches: BracketMatchInput[] = [
    {
      id: "match-73",
      matchNumber: 73,
      stage: "ROUND_OF_32",
      homeTeamId: null,
      awayTeamId: null,
      placeholderHome: "Runner-up Group A",
      placeholderAway: "Runner-up Group B",
    },
    {
      id: "match-75",
      matchNumber: 75,
      stage: "ROUND_OF_32",
      homeTeamId: null,
      awayTeamId: null,
      placeholderHome: "Winner Group F",
      placeholderAway: "Runner-up Group C",
    },
    {
      id: "match-90",
      matchNumber: 90,
      stage: "ROUND_OF_16",
      homeTeamId: null,
      awayTeamId: null,
      placeholderHome: "Winner Match 73",
      placeholderAway: "Winner Match 75",
    },
    {
      id: "match-101",
      matchNumber: 101,
      stage: "SEMI_FINAL",
      homeTeamId: null,
      awayTeamId: null,
      placeholderHome: "Winner Match 97",
      placeholderAway: "Winner Match 98",
    },
    {
      id: "match-102",
      matchNumber: 102,
      stage: "SEMI_FINAL",
      homeTeamId: null,
      awayTeamId: null,
      placeholderHome: "Winner Match 99",
      placeholderAway: "Winner Match 100",
    },
    {
      id: "match-103",
      matchNumber: 103,
      stage: "THIRD_PLACE",
      homeTeamId: null,
      awayTeamId: null,
      placeholderHome: "Loser Match 101",
      placeholderAway: "Loser Match 102",
    },
  ];

  const r32PlaceholderMap = new Map<string, string>([
    ["Runner-up Group A", "team-A2"],
    ["Runner-up Group B", "team-B2"],
    ["Winner Group F", "team-F1"],
    ["Runner-up Group C", "team-C2"],
  ]);

  return { matches, r32PlaceholderMap };
}

// ─── Tests ────────────────────────────────────────────────────────────────

describe("resolveKnockoutTeam — stale-state reproduction (R16 phantom)", () => {
  /**
   * Reproduction of the production bug. The user's localStorage carried over a
   * `knockoutAdvancers[match-73]` value from BEFORE the bracket-wiring fix. In
   * the OLD layout, M73 had different placeholders, so the saved advancer is a
   * teamId that is NOT a current participant of M73. The pre-fix resolver
   * propagated that team upward as the winner of M73 on a draw — producing a
   * phantom team in the R16. The new resolver must reject the stale advancer
   * and return null instead.
   */
  it("returns null for the R16 home slot when M73's stored advancer is not a current participant", () => {
    const { matches, r32PlaceholderMap } = makeFixture();
    const matchScores: Record<string, ScoreEntry> = {
      "match-73": { homeScore: 1, awayScore: 1 },
      "match-75": { homeScore: 2, awayScore: 0 },
    };
    const knockoutAdvancers: Record<string, string> = {
      "match-73": "team-PHANTOM-from-pre-fix-layout",
    };

    const r16 = matches.find((m) => m.matchNumber === 90)!;
    const home = resolveKnockoutTeam(r16, "home", matches, matchScores, knockoutAdvancers, r32PlaceholderMap);
    expect(home).toBeNull();

    const away = resolveKnockoutTeam(r16, "away", matches, matchScores, knockoutAdvancers, r32PlaceholderMap);
    expect(away).toBe("team-F1");
  });

  it("does not propagate a stale advancer even when the source match has a decisive score", () => {
    const { matches, r32PlaceholderMap } = makeFixture();
    const matchScores: Record<string, ScoreEntry> = {
      "match-73": { homeScore: 2, awayScore: 1 },
      "match-75": { homeScore: 2, awayScore: 0 },
    };
    const knockoutAdvancers: Record<string, string> = {
      "match-73": "team-PHANTOM-from-pre-fix-layout",
    };

    const r16 = matches.find((m) => m.matchNumber === 90)!;
    const home = resolveKnockoutTeam(r16, "home", matches, matchScores, knockoutAdvancers, r32PlaceholderMap);
    expect(home).toBeNull();
  });
});

describe("resolveKnockoutTeam — Winner Match advancer-membership guard", () => {
  it("returns null when knockoutAdvancers[m] is set to a teamId that is neither sourceHome nor sourceAway", () => {
    const { matches, r32PlaceholderMap } = makeFixture();
    const matchScores: Record<string, ScoreEntry> = {
      "match-73": { homeScore: 0, awayScore: 0 },
      "match-75": { homeScore: 1, awayScore: 0 },
    };
    const knockoutAdvancers: Record<string, string> = {
      "match-73": "team-NOT-A-PARTICIPANT",
    };

    const r16 = matches.find((m) => m.matchNumber === 90)!;
    expect(
      resolveKnockoutTeam(r16, "home", matches, matchScores, knockoutAdvancers, r32PlaceholderMap),
    ).toBeNull();
  });

  it("returns the chosen advancer on a draw when the advancer IS a current participant", () => {
    const { matches, r32PlaceholderMap } = makeFixture();
    const matchScores: Record<string, ScoreEntry> = {
      "match-73": { homeScore: 0, awayScore: 0 },
      "match-75": { homeScore: 1, awayScore: 0 },
    };
    const knockoutAdvancers: Record<string, string> = {
      "match-73": "team-A2",
    };

    const r16 = matches.find((m) => m.matchNumber === 90)!;
    expect(
      resolveKnockoutTeam(r16, "home", matches, matchScores, knockoutAdvancers, r32PlaceholderMap),
    ).toBe("team-A2");
  });

  it("returns null on a draw with no advancer chosen", () => {
    const { matches, r32PlaceholderMap } = makeFixture();
    const matchScores: Record<string, ScoreEntry> = {
      "match-73": { homeScore: 1, awayScore: 1 },
      "match-75": { homeScore: 2, awayScore: 0 },
    };
    const knockoutAdvancers: Record<string, string> = {};

    const r16 = matches.find((m) => m.matchNumber === 90)!;
    expect(
      resolveKnockoutTeam(r16, "home", matches, matchScores, knockoutAdvancers, r32PlaceholderMap),
    ).toBeNull();
  });
});

describe("resolveKnockoutTeam — Loser Match branch tightening", () => {
  /**
   * Pre-fix code returned `sourceHome` whenever the stored advancer didn't
   * equal sourceHome — including stale advancer values that matched neither
   * participant. The tightened branch must return null instead.
   */
  it("third-place match returns null when SF advancer is not a participant", () => {
    const { matches, r32PlaceholderMap } = makeFixture();

    // Synthesise resolved SF participants by short-circuiting through scores
    // for upstream M97-M100. Easiest: stub M97-M100 as ROUND_OF_32 lookups via
    // the same placeholderMap so resolveKnockoutTeam treats them as leaves.
    const augmentedMatches: BracketMatchInput[] = [
      ...matches,
      {
        id: "match-97",
        matchNumber: 97,
        stage: "ROUND_OF_32",
        homeTeamId: null,
        awayTeamId: null,
        placeholderHome: "leaf-97-home",
        placeholderAway: "leaf-97-away",
      },
      {
        id: "match-98",
        matchNumber: 98,
        stage: "ROUND_OF_32",
        homeTeamId: null,
        awayTeamId: null,
        placeholderHome: "leaf-98-home",
        placeholderAway: "leaf-98-away",
      },
      {
        id: "match-99",
        matchNumber: 99,
        stage: "ROUND_OF_32",
        homeTeamId: null,
        awayTeamId: null,
        placeholderHome: "leaf-99-home",
        placeholderAway: "leaf-99-away",
      },
      {
        id: "match-100",
        matchNumber: 100,
        stage: "ROUND_OF_32",
        homeTeamId: null,
        awayTeamId: null,
        placeholderHome: "leaf-100-home",
        placeholderAway: "leaf-100-away",
      },
    ];

    const augmentedR32Map = new Map<string, string>([
      ...r32PlaceholderMap,
      ["leaf-97-home", "team-97H"],
      ["leaf-97-away", "team-97A"],
      ["leaf-98-home", "team-98H"],
      ["leaf-98-away", "team-98A"],
      ["leaf-99-home", "team-99H"],
      ["leaf-99-away", "team-99A"],
      ["leaf-100-home", "team-100H"],
      ["leaf-100-away", "team-100A"],
    ]);

    const matchScores: Record<string, ScoreEntry> = {
      "match-97": { homeScore: 1, awayScore: 0 },
      "match-98": { homeScore: 1, awayScore: 0 },
      "match-99": { homeScore: 1, awayScore: 0 },
      "match-100": { homeScore: 1, awayScore: 0 },
      "match-101": { homeScore: 0, awayScore: 0 },
      "match-102": { homeScore: 1, awayScore: 0 },
    };
    const knockoutAdvancers: Record<string, string> = {
      "match-101": "team-NOT-A-PARTICIPANT",
    };

    const m103 = augmentedMatches.find((m) => m.matchNumber === 103)!;
    expect(
      resolveKnockoutTeam(m103, "home", augmentedMatches, matchScores, knockoutAdvancers, augmentedR32Map),
    ).toBeNull();
  });

  it("third-place match returns the loser correctly when the advancer IS a participant", () => {
    const { matches, r32PlaceholderMap } = makeFixture();
    const augmentedMatches: BracketMatchInput[] = [
      ...matches,
      { id: "match-97", matchNumber: 97, stage: "ROUND_OF_32", homeTeamId: null, awayTeamId: null, placeholderHome: "leaf-97-home", placeholderAway: "leaf-97-away" },
      { id: "match-98", matchNumber: 98, stage: "ROUND_OF_32", homeTeamId: null, awayTeamId: null, placeholderHome: "leaf-98-home", placeholderAway: "leaf-98-away" },
      { id: "match-99", matchNumber: 99, stage: "ROUND_OF_32", homeTeamId: null, awayTeamId: null, placeholderHome: "leaf-99-home", placeholderAway: "leaf-99-away" },
      { id: "match-100", matchNumber: 100, stage: "ROUND_OF_32", homeTeamId: null, awayTeamId: null, placeholderHome: "leaf-100-home", placeholderAway: "leaf-100-away" },
    ];
    const augmentedR32Map = new Map<string, string>([
      ...r32PlaceholderMap,
      ["leaf-97-home", "team-97H"], ["leaf-97-away", "team-97A"],
      ["leaf-98-home", "team-98H"], ["leaf-98-away", "team-98A"],
      ["leaf-99-home", "team-99H"], ["leaf-99-away", "team-99A"],
      ["leaf-100-home", "team-100H"], ["leaf-100-away", "team-100A"],
    ]);

    // SF1 (M101) participants: Winner 97 = team-97H, Winner 98 = team-98H.
    // Draw + advancer team-97H means team-98H is the loser.
    const matchScores: Record<string, ScoreEntry> = {
      "match-97": { homeScore: 1, awayScore: 0 },
      "match-98": { homeScore: 1, awayScore: 0 },
      "match-99": { homeScore: 1, awayScore: 0 },
      "match-100": { homeScore: 1, awayScore: 0 },
      "match-101": { homeScore: 0, awayScore: 0 },
      "match-102": { homeScore: 0, awayScore: 1 },
    };
    const knockoutAdvancers: Record<string, string> = {
      "match-101": "team-97H",
    };

    const m103 = augmentedMatches.find((m) => m.matchNumber === 103)!;
    expect(
      resolveKnockoutTeam(m103, "home", augmentedMatches, matchScores, knockoutAdvancers, augmentedR32Map),
    ).toBe("team-98H");
  });
});

describe("resolveKnockoutTeam — round-trip with consistent state", () => {
  it("R16 match resolves to the right participants when scores + advancers are clean", () => {
    const { matches, r32PlaceholderMap } = makeFixture();
    const matchScores: Record<string, ScoreEntry> = {
      "match-73": { homeScore: 2, awayScore: 1 },
      "match-75": { homeScore: 0, awayScore: 3 },
    };
    const knockoutAdvancers: Record<string, string> = {};

    const r16 = matches.find((m) => m.matchNumber === 90)!;
    expect(
      resolveKnockoutTeam(r16, "home", matches, matchScores, knockoutAdvancers, r32PlaceholderMap),
    ).toBe("team-A2");
    expect(
      resolveKnockoutTeam(r16, "away", matches, matchScores, knockoutAdvancers, r32PlaceholderMap),
    ).toBe("team-C2");
  });
});
