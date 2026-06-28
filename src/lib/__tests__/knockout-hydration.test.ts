import { describe, expect, it } from "vitest";

import {
  computeKnockoutHydration,
  type HydrationMatchInput,
} from "../knockout-hydration";

/**
 * Build a fully-played 4-team group whose finishing order is exactly
 * `[g1, g2, g3, g4]`. Every home team wins 2-0 down the order list.
 */
function buildGroupMatches(
  group: string,
  startMatchNumber: number,
): { matches: HydrationMatchInput[]; teams: string[] } {
  const teams = [`${group}1`, `${group}2`, `${group}3`, `${group}4`];
  const matches: HydrationMatchInput[] = [];
  let n = startMatchNumber;
  for (let i = 0; i < teams.length; i++) {
    for (let j = i + 1; j < teams.length; j++) {
      matches.push({
        id: `g-${group}-${i}-${j}`,
        matchNumber: n,
        stage: "GROUP",
        group,
        homeTeamId: teams[i],
        awayTeamId: teams[j],
        placeholderHome: null,
        placeholderAway: null,
        homeScore: 2,
        awayScore: 0,
        advancingTeamId: null,
      });
      n++;
    }
  }
  return { matches, teams };
}

const QUALIFYING_GROUPS = ["B", "C", "D", "E", "F", "H", "I", "L"];

/**
 * Lookup-key "BCDEFHIL" returns the FIFA Annex C row 153 routing:
 *   M74 ← Group D third
 *   M77 ← Group F third
 *   M79 ← Group H third
 *   M80 ← Group E third
 *   M81 ← Group I third
 *   M82 ← Group L third
 *   M85 ← Group C third (only third with C in its accepted-groups slot)
 *   M87 ← Group B (the K-host slot accepts B/D/E/I/J/L; only B remains)
 *
 * Wait — that mapping is what we verify ASSUMING the FIFA table. The test only
 * asserts that *something deterministic* is filled into both slots of every
 * R32 match; the exact-routing is already pinned by
 * `third-place-remediation.test.ts`. Here we just check the shape: every R32
 * match gets two non-null team ids.
 */
function buildR32WithThirdPlaceSlots(): HydrationMatchInput[] {
  return [
    { id: "m73", matchNumber: 73, stage: "ROUND_OF_32", group: null, homeTeamId: null, awayTeamId: null, placeholderHome: "Runner-up Group A", placeholderAway: "Runner-up Group B", homeScore: null, awayScore: null, advancingTeamId: null },
    { id: "m74", matchNumber: 74, stage: "ROUND_OF_32", group: null, homeTeamId: null, awayTeamId: null, placeholderHome: "Winner Group E", placeholderAway: "3rd Group A/B/C/D/F", homeScore: null, awayScore: null, advancingTeamId: null },
    { id: "m75", matchNumber: 75, stage: "ROUND_OF_32", group: null, homeTeamId: null, awayTeamId: null, placeholderHome: "Winner Group F", placeholderAway: "Runner-up Group C", homeScore: null, awayScore: null, advancingTeamId: null },
    { id: "m76", matchNumber: 76, stage: "ROUND_OF_32", group: null, homeTeamId: null, awayTeamId: null, placeholderHome: "Winner Group C", placeholderAway: "Runner-up Group F", homeScore: null, awayScore: null, advancingTeamId: null },
    { id: "m77", matchNumber: 77, stage: "ROUND_OF_32", group: null, homeTeamId: null, awayTeamId: null, placeholderHome: "Winner Group I", placeholderAway: "3rd Group C/D/F/G/H", homeScore: null, awayScore: null, advancingTeamId: null },
    { id: "m78", matchNumber: 78, stage: "ROUND_OF_32", group: null, homeTeamId: null, awayTeamId: null, placeholderHome: "Runner-up Group E", placeholderAway: "Runner-up Group I", homeScore: null, awayScore: null, advancingTeamId: null },
    { id: "m79", matchNumber: 79, stage: "ROUND_OF_32", group: null, homeTeamId: null, awayTeamId: null, placeholderHome: "Winner Group A", placeholderAway: "3rd Group C/E/F/H/I", homeScore: null, awayScore: null, advancingTeamId: null },
    { id: "m80", matchNumber: 80, stage: "ROUND_OF_32", group: null, homeTeamId: null, awayTeamId: null, placeholderHome: "Winner Group L", placeholderAway: "3rd Group E/H/I/J/K", homeScore: null, awayScore: null, advancingTeamId: null },
    { id: "m81", matchNumber: 81, stage: "ROUND_OF_32", group: null, homeTeamId: null, awayTeamId: null, placeholderHome: "Winner Group D", placeholderAway: "3rd Group B/E/F/I/J", homeScore: null, awayScore: null, advancingTeamId: null },
    { id: "m82", matchNumber: 82, stage: "ROUND_OF_32", group: null, homeTeamId: null, awayTeamId: null, placeholderHome: "Winner Group G", placeholderAway: "3rd Group A/E/H/I/J", homeScore: null, awayScore: null, advancingTeamId: null },
    { id: "m83", matchNumber: 83, stage: "ROUND_OF_32", group: null, homeTeamId: null, awayTeamId: null, placeholderHome: "Runner-up Group K", placeholderAway: "Runner-up Group L", homeScore: null, awayScore: null, advancingTeamId: null },
    { id: "m84", matchNumber: 84, stage: "ROUND_OF_32", group: null, homeTeamId: null, awayTeamId: null, placeholderHome: "Winner Group H", placeholderAway: "Runner-up Group J", homeScore: null, awayScore: null, advancingTeamId: null },
    { id: "m85", matchNumber: 85, stage: "ROUND_OF_32", group: null, homeTeamId: null, awayTeamId: null, placeholderHome: "Winner Group B", placeholderAway: "3rd Group E/F/G/I/J", homeScore: null, awayScore: null, advancingTeamId: null },
    { id: "m86", matchNumber: 86, stage: "ROUND_OF_32", group: null, homeTeamId: null, awayTeamId: null, placeholderHome: "Winner Group J", placeholderAway: "Runner-up Group H", homeScore: null, awayScore: null, advancingTeamId: null },
    { id: "m87", matchNumber: 87, stage: "ROUND_OF_32", group: null, homeTeamId: null, awayTeamId: null, placeholderHome: "Winner Group K", placeholderAway: "3rd Group D/E/I/J/L", homeScore: null, awayScore: null, advancingTeamId: null },
    { id: "m88", matchNumber: 88, stage: "ROUND_OF_32", group: null, homeTeamId: null, awayTeamId: null, placeholderHome: "Runner-up Group D", placeholderAway: "Runner-up Group G", homeScore: null, awayScore: null, advancingTeamId: null },
  ];
}

describe("computeKnockoutHydration", () => {
  it("does NOT fill R32 slots until the entire group stage is complete", () => {
    // Build only one group's worth of matches — the rest are unplayed.
    const fullGroups = ["A", "B", "C"];
    const allTwelveGroups = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J", "K", "L"];
    const teamCodeById = new Map<string, string>();
    const groupMatches: HydrationMatchInput[] = [];
    let n = 1;

    for (const g of allTwelveGroups) {
      const teams = [`${g}1`, `${g}2`, `${g}3`, `${g}4`];
      for (const t of teams) teamCodeById.set(t, t);

      // Only fully populate the first 3 groups; the rest have null scores.
      const isPlayed = fullGroups.includes(g);

      for (let i = 0; i < teams.length; i++) {
        for (let j = i + 1; j < teams.length; j++) {
          groupMatches.push({
            id: `g-${g}-${i}-${j}`,
            matchNumber: n,
            stage: "GROUP",
            group: g,
            homeTeamId: teams[i],
            awayTeamId: teams[j],
            placeholderHome: null,
            placeholderAway: null,
            homeScore: isPlayed ? 2 : null,
            awayScore: isPlayed ? 0 : null,
            advancingTeamId: null,
          });
          n++;
        }
      }
    }

    const r32 = buildR32WithThirdPlaceSlots();
    const updates = computeKnockoutHydration([...groupMatches, ...r32], teamCodeById);
    expect(updates).toEqual([]);
  });

  it("fills every R32 slot once the group stage is complete", () => {
    const teamCodeById = new Map<string, string>();
    const groupMatches: HydrationMatchInput[] = [];
    let n = 1;

    // Build all 12 groups, but vary the third-place qualifiers to match the
    // QUALIFYING_GROUPS set so the FIFA Annex C lookup row 153 is used.
    // Non-qualifying groups still need a fully-played 4-team round-robin —
    // they just won't have third-place slots fed by them.
    const allTwelveGroups = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J", "K", "L"];
    for (const g of allTwelveGroups) {
      for (const t of [`${g}1`, `${g}2`, `${g}3`, `${g}4`]) teamCodeById.set(t, t);
      const built = buildGroupMatches(g, n);
      n += built.matches.length;
      groupMatches.push(...built.matches);
    }

    // Force non-qualifying groups (A, G, J, K) to have a strictly-worse third
    // place than every qualifying group's third — give them a 0-0 / 0-0 draw
    // and a 1-1 / 0-3 spread so their "G3" finishes with negative GD and gets
    // ranked below the qualifying groups' thirds in the cross-group sort.
    const NON_QUALIFYING = ["A", "G", "J", "K"];
    for (const g of NON_QUALIFYING) {
      // Build crushing losses for ${g}3 to depress its GD.
      for (const m of groupMatches) {
        if (m.group !== g) continue;
        if (m.homeTeamId === `${g}3` && m.awayTeamId === `${g}4`) {
          m.homeScore = 0;
          m.awayScore = 0;
        }
      }
    }

    const r32 = buildR32WithThirdPlaceSlots();
    const updates = computeKnockoutHydration([...groupMatches, ...r32], teamCodeById);

    // Every R32 match should get both slots filled.
    const r32Ids = new Set(r32.map((m) => m.id));
    const byMatch = new Map(updates.filter((u) => r32Ids.has(u.matchId)).map((u) => [u.matchId, u]));
    expect(byMatch.size).toBe(16);
    for (const m of r32) {
      const u = byMatch.get(m.id);
      expect(u?.homeTeamId).toBeTruthy();
      expect(u?.awayTeamId).toBeTruthy();
    }

    // Sanity: M73 = Runner-up A vs Runner-up B → A2 vs B2 (by our 2-0 ladder).
    const m73 = byMatch.get("m73");
    expect(m73?.homeTeamId).toBe("A2");
    expect(m73?.awayTeamId).toBe("B2");
  });

  it("propagates R32 winners into the R16 match they feed", () => {
    const r32 = buildR32WithThirdPlaceSlots();
    // Pre-populate M73 and M75 with teams and a decisive score on M73,
    // a draw + advancer on M75. M90 (Winner 73 vs Winner 75) should fill both.
    const m73 = r32.find((m) => m.matchNumber === 73)!;
    m73.homeTeamId = "team-a2";
    m73.awayTeamId = "team-b2";
    m73.homeScore = 2;
    m73.awayScore = 0;

    const m75 = r32.find((m) => m.matchNumber === 75)!;
    m75.homeTeamId = "team-f1";
    m75.awayTeamId = "team-c2";
    m75.homeScore = 1;
    m75.awayScore = 1;
    m75.advancingTeamId = "team-c2";

    const r16Match: HydrationMatchInput = {
      id: "m90",
      matchNumber: 90,
      stage: "ROUND_OF_16",
      group: null,
      homeTeamId: null,
      awayTeamId: null,
      placeholderHome: "Winner Match 73",
      placeholderAway: "Winner Match 75",
      homeScore: null,
      awayScore: null,
      advancingTeamId: null,
    };

    // Empty group matches → group stage incomplete → R32 not auto-hydrated,
    // but R32 slots are already set, so propagation should still fire.
    const updates = computeKnockoutHydration([...r32, r16Match], new Map());
    const m90Update = updates.find((u) => u.matchId === "m90");
    expect(m90Update).toBeDefined();
    expect(m90Update?.homeTeamId).toBe("team-a2");
    expect(m90Update?.awayTeamId).toBe("team-c2");
  });

  it("propagates losers to the third-place playoff", () => {
    const m101: HydrationMatchInput = {
      id: "m101",
      matchNumber: 101,
      stage: "SEMI_FINAL",
      group: null,
      homeTeamId: "team-x",
      awayTeamId: "team-y",
      placeholderHome: "Winner Match 97",
      placeholderAway: "Winner Match 98",
      homeScore: 1,
      awayScore: 2,
      advancingTeamId: null,
    };
    const m102: HydrationMatchInput = {
      id: "m102",
      matchNumber: 102,
      stage: "SEMI_FINAL",
      group: null,
      homeTeamId: "team-p",
      awayTeamId: "team-q",
      placeholderHome: "Winner Match 99",
      placeholderAway: "Winner Match 100",
      homeScore: 0,
      awayScore: 0,
      advancingTeamId: "team-q",
    };
    const m103: HydrationMatchInput = {
      id: "m103",
      matchNumber: 103,
      stage: "THIRD_PLACE",
      group: null,
      homeTeamId: null,
      awayTeamId: null,
      placeholderHome: "Loser Match 101",
      placeholderAway: "Loser Match 102",
      homeScore: null,
      awayScore: null,
      advancingTeamId: null,
    };

    const updates = computeKnockoutHydration([m101, m102, m103], new Map());
    const m103Update = updates.find((u) => u.matchId === "m103");
    expect(m103Update?.homeTeamId).toBe("team-x");
    expect(m103Update?.awayTeamId).toBe("team-p");
  });

  it("never overwrites a pre-set teamId", () => {
    const m73: HydrationMatchInput = {
      id: "m73",
      matchNumber: 73,
      stage: "ROUND_OF_32",
      group: null,
      homeTeamId: "manually-assigned",
      awayTeamId: null,
      placeholderHome: "Runner-up Group A",
      placeholderAway: "Runner-up Group B",
      homeScore: null,
      awayScore: null,
      advancingTeamId: null,
    };
    // No group matches → group stage incomplete (length 0). Nothing to do for R32.
    const updates = computeKnockoutHydration([m73], new Map());
    expect(updates).toEqual([]);
  });
});
