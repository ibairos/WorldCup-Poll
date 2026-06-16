import { describe, expect, it } from "vitest";

import {
  R32_OLD_TO_NEW_MATCH_NUMBER,
  R32_MATCH_NUMBERS,
  R16_ONWARD_MATCH_NUMBERS,
  isR32RelocationBijection,
  relocateR32Predictions,
  type R32PredictionContent,
} from "../bracket-remediation";
import { R32_PLACEHOLDERS } from "../../../prisma/data/knockout-layout";

// The OLD (pre-fix) R32 layout — the buggy match-number → matchup assignment
// that already-stored predictions were created against. Captured verbatim from
// the git history (commit before 0aebf83). Used to PROVE the relocation map
// moves each stored matchup onto the number that now hosts the same matchup.
const OLD_R32_BY_NUMBER: Record<number, [string, string]> = {
  73: ["Runner-up Group A", "Runner-up Group B"],
  74: ["Winner Group C", "Runner-up Group F"],
  75: ["Winner Group E", "3rd Group A/B/C/D/F"],
  76: ["Winner Group F", "Runner-up Group C"],
  77: ["Runner-up Group E", "Runner-up Group I"],
  78: ["Winner Group I", "3rd Group C/D/F/G/H"],
  79: ["Winner Group A", "3rd Group C/E/F/H/I"],
  80: ["Winner Group L", "3rd Group E/H/I/J/K"],
  81: ["Winner Group G", "3rd Group A/E/H/I/J"],
  82: ["Winner Group D", "3rd Group B/E/F/I/J"],
  83: ["Winner Group H", "Runner-up Group J"],
  84: ["Runner-up Group K", "Runner-up Group L"],
  85: ["Winner Group B", "3rd Group E/F/G/I/J"],
  86: ["Runner-up Group D", "Runner-up Group G"],
  87: ["Winner Group J", "Runner-up Group H"],
  88: ["Winner Group K", "3rd Group D/E/I/J/L"],
};

describe("R32 relocation map", () => {
  it("is a bijection over the 16 R32 match numbers", () => {
    expect(isR32RelocationBijection()).toBe(true);
  });

  it("maps each OLD number onto the NEW number now hosting the same matchup, preserving home/away orientation", () => {
    const newByNumber = new Map(
      R32_PLACEHOLDERS.map((p) => [p.matchNumber, [p.placeholderHome, p.placeholderAway] as [string, string]]),
    );

    for (const oldNum of R32_MATCH_NUMBERS) {
      const newNum = R32_OLD_TO_NEW_MATCH_NUMBER[oldNum];
      const oldMatchup = OLD_R32_BY_NUMBER[oldNum];
      const newMatchup = newByNumber.get(newNum);
      expect(newMatchup, `new layout has match ${newNum}`).toBeDefined();
      // Orientation-sensitive equality: home stays home, away stays away.
      expect(newMatchup, `old match ${oldNum} matchup must equal new match ${newNum} matchup`).toEqual(oldMatchup);
    }
  });

  it("covers exactly R32 (73-88) and never touches R16-onward (89-104)", () => {
    expect(R32_MATCH_NUMBERS).toEqual([73, 74, 75, 76, 77, 78, 79, 80, 81, 82, 83, 84, 85, 86, 87, 88]);
    expect(R16_ONWARD_MATCH_NUMBERS).toEqual([89, 90, 91, 92, 93, 94, 95, 96, 97, 98, 99, 100, 101, 102, 103, 104]);
    const overlap = R32_MATCH_NUMBERS.filter((n) => R16_ONWARD_MATCH_NUMBERS.includes(n));
    expect(overlap).toEqual([]);
  });
});

describe("relocateR32Predictions", () => {
  function content(tag: string): R32PredictionContent {
    return {
      predictedHomeScore: 1,
      predictedAwayScore: 0,
      predictedHomeTeamId: `home-${tag}`,
      predictedAwayTeamId: `away-${tag}`,
      predictedAdvancingTeamId: null,
    };
  }

  it("moves content to the mapped target number (incl. 3-cycles) without loss", () => {
    const source = new Map<number, R32PredictionContent>();
    for (const n of R32_MATCH_NUMBERS) source.set(n, content(String(n)));

    const out = relocateR32Predictions(source);

    // Same number of entries — nothing dropped or duplicated.
    expect(out.size).toBe(source.size);

    // Every old prediction lands on its mapped target, intact.
    for (const oldNum of R32_MATCH_NUMBERS) {
      const target = R32_OLD_TO_NEW_MATCH_NUMBER[oldNum];
      expect(out.get(target)).toEqual(content(String(oldNum)));
    }
  });

  it("handles the 74→76→75→74 cycle correctly", () => {
    const source = new Map<number, R32PredictionContent>([
      [74, content("74")],
      [75, content("75")],
      [76, content("76")],
    ]);
    const out = relocateR32Predictions(source);
    expect(out.get(76)).toEqual(content("74"));
    expect(out.get(74)).toEqual(content("75"));
    expect(out.get(75)).toEqual(content("76"));
  });

  it("ignores source numbers absent from the map", () => {
    const source = new Map<number, R32PredictionContent>([[999, content("x")]]);
    const out = relocateR32Predictions(source);
    expect(out.size).toBe(0);
  });

  it("is idempotent-safe only when applied once (documents the contract)", () => {
    // Applying the relocation twice does NOT return to identity (it's not an
    // involution), which is why the migration script must guard against
    // double-application. This test documents that property.
    const source = new Map<number, R32PredictionContent>();
    for (const n of R32_MATCH_NUMBERS) source.set(n, content(String(n)));
    const once = relocateR32Predictions(source);
    const twice = relocateR32Predictions(once);
    // 74→76 then 76→75, so content("74") ends on 75 after two passes.
    expect(twice.get(75)).toEqual(content("74"));
  });
});
