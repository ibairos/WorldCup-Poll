import { describe, expect, it } from "vitest";
import {
  evaluateAdvancementUpdates,
  type AdvancementPredictionRow,
} from "@/lib/scoring/advancement-scoring";

const rules = new Map<string, number>([
  ["ADVANCEMENT_ROUND_OF_32", 1],
  ["ADVANCEMENT_ROUND_OF_16", 2],
]);

function pred(overrides: Partial<AdvancementPredictionRow>): AdvancementPredictionRow {
  return {
    id: "p1",
    stage: "ROUND_OF_32",
    teamId: "team-a",
    pointsEarned: 0,
    ...overrides,
  };
}

describe("evaluateAdvancementUpdates", () => {
  it("awards points when the predicted team is in the advanced set", () => {
    const advanced = new Map<string, Set<string>>([
      ["ROUND_OF_32", new Set(["team-a"])],
    ]);
    const updates = evaluateAdvancementUpdates(advanced, [pred({})], rules);
    expect(updates).toEqual([{ id: "p1", pointsEarned: 1 }]);
  });

  it("does not award points when the stage has no advanced teams", () => {
    const advanced = new Map<string, Set<string>>();
    const updates = evaluateAdvancementUpdates(advanced, [pred({})], rules);
    expect(updates).toEqual([]);
  });

  it("reverts previously awarded points back to 0 when the team is no longer advanced", () => {
    const advanced = new Map<string, Set<string>>();
    const updates = evaluateAdvancementUpdates(
      advanced,
      [pred({ pointsEarned: 1 })],
      rules
    );
    expect(updates).toEqual([{ id: "p1", pointsEarned: 0 }]);
  });

  it("produces no update when the points are already correct", () => {
    const advanced = new Map<string, Set<string>>([
      ["ROUND_OF_32", new Set(["team-a"])],
    ]);
    const updates = evaluateAdvancementUpdates(
      advanced,
      [pred({ pointsEarned: 1 })],
      rules
    );
    expect(updates).toEqual([]);
  });

  it("does not award points for a team that did not advance", () => {
    const advanced = new Map<string, Set<string>>([
      ["ROUND_OF_32", new Set(["team-b"])],
    ]);
    const updates = evaluateAdvancementUpdates(advanced, [pred({})], rules);
    expect(updates).toEqual([]);
  });
});
