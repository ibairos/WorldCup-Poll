import { describe, expect, it } from "vitest";

import {
  FINAL_PAIRING,
  KNOCKOUT_PLACEHOLDERS,
  QF_PAIRINGS,
  R16_PAIRINGS,
  R32_PLACEHOLDERS,
  SF_PAIRINGS,
  THIRD_PLACE_PAIRING,
} from "../../../prisma/data/knockout-layout";

const GROUPS = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J", "K", "L"] as const;

const WINNER_GROUP_RE = /^Winner Group ([A-L])$/;
const RUNNER_UP_GROUP_RE = /^Runner-up Group ([A-L])$/;
const THIRD_GROUP_RE = /^3rd Group ([A-L/]+)$/;
const WINNER_MATCH_RE = /^Winner Match (\d+)$/;
const LOSER_MATCH_RE = /^Loser Match (\d+)$/;

describe("R32 placeholder structure (FIFA Annex C)", () => {
  it("has exactly 16 R32 entries with match numbers 73–88", () => {
    expect(R32_PLACEHOLDERS).toHaveLength(16);
    const numbers = R32_PLACEHOLDERS.map((p) => p.matchNumber).sort((a, b) => a - b);
    expect(numbers).toEqual(Array.from({ length: 16 }, (_, i) => 73 + i));
  });

  it("each group letter A–L appears exactly once as Winner Group X", () => {
    const winners = new Map<string, number>();
    for (const entry of R32_PLACEHOLDERS) {
      for (const placeholder of [entry.placeholderHome, entry.placeholderAway]) {
        const match = WINNER_GROUP_RE.exec(placeholder);
        if (match) {
          const letter = match[1];
          winners.set(letter, (winners.get(letter) ?? 0) + 1);
        }
      }
    }
    for (const group of GROUPS) {
      expect(winners.get(group), `Winner Group ${group}`).toBe(1);
    }
    expect(winners.size).toBe(GROUPS.length);
  });

  it("each group letter A–L appears exactly once as Runner-up Group X", () => {
    const runners = new Map<string, number>();
    for (const entry of R32_PLACEHOLDERS) {
      for (const placeholder of [entry.placeholderHome, entry.placeholderAway]) {
        const match = RUNNER_UP_GROUP_RE.exec(placeholder);
        if (match) {
          const letter = match[1];
          runners.set(letter, (runners.get(letter) ?? 0) + 1);
        }
      }
    }
    for (const group of GROUPS) {
      expect(runners.get(group), `Runner-up Group ${group}`).toBe(1);
    }
    expect(runners.size).toBe(GROUPS.length);
  });

  it("contains exactly 8 third-place placeholders, each listing 5 groups", () => {
    const thirdSlots: string[] = [];
    for (const entry of R32_PLACEHOLDERS) {
      for (const placeholder of [entry.placeholderHome, entry.placeholderAway]) {
        if (THIRD_GROUP_RE.test(placeholder)) {
          thirdSlots.push(placeholder);
        }
      }
    }
    expect(thirdSlots).toHaveLength(8);

    for (const slot of thirdSlots) {
      const match = THIRD_GROUP_RE.exec(slot);
      expect(match, `placeholder "${slot}" matches /^3rd Group [A-L/]+$/`).not.toBeNull();
      const letters = match![1].split("/");
      expect(letters, `${slot} lists exactly 5 groups`).toHaveLength(5);
      for (const letter of letters) {
        expect(GROUPS).toContain(letter);
      }
      // Letters should be unique within a slot
      expect(new Set(letters).size).toBe(letters.length);
    }
  });

  it("all 16 R32 matches produce 32 distinct placeholder slots", () => {
    const slots = R32_PLACEHOLDERS.flatMap((p) => [p.placeholderHome, p.placeholderAway]);
    expect(slots).toHaveLength(32);
    expect(new Set(slots).size).toBe(32);
  });

  it("R32 placeholders only use Winner / Runner-up / 3rd Group forms", () => {
    for (const entry of R32_PLACEHOLDERS) {
      for (const placeholder of [entry.placeholderHome, entry.placeholderAway]) {
        const isWinner = WINNER_GROUP_RE.test(placeholder);
        const isRunner = RUNNER_UP_GROUP_RE.test(placeholder);
        const isThird = THIRD_GROUP_RE.test(placeholder);
        expect(
          isWinner || isRunner || isThird,
          `R32 placeholder "${placeholder}" must match Winner/Runner-up/3rd Group`
        ).toBe(true);
      }
    }
  });
});

describe("R16 / QF / SF / 3rd / Final placeholder structure", () => {
  it("R16 references R32 winners (match numbers 73–88) only, with match numbers 89–96", () => {
    expect(R16_PAIRINGS).toHaveLength(8);
    const numbers = R16_PAIRINGS.map((p) => p.matchNumber).sort((a, b) => a - b);
    expect(numbers).toEqual([89, 90, 91, 92, 93, 94, 95, 96]);

    const referenced = new Set<number>();
    for (const entry of R16_PAIRINGS) {
      for (const placeholder of [entry.placeholderHome, entry.placeholderAway]) {
        const match = WINNER_MATCH_RE.exec(placeholder);
        expect(match, `R16 placeholder "${placeholder}" matches /^Winner Match (\\d+)$/`).not.toBeNull();
        const num = Number(match![1]);
        expect(num).toBeGreaterThanOrEqual(73);
        expect(num).toBeLessThanOrEqual(88);
        referenced.add(num);
      }
    }
    expect(referenced.size).toBe(16);
  });

  it("QF references R16 winners (match numbers 89–96) only, with match numbers 97–100", () => {
    expect(QF_PAIRINGS).toHaveLength(4);
    const numbers = QF_PAIRINGS.map((p) => p.matchNumber).sort((a, b) => a - b);
    expect(numbers).toEqual([97, 98, 99, 100]);

    const referenced = new Set<number>();
    for (const entry of QF_PAIRINGS) {
      for (const placeholder of [entry.placeholderHome, entry.placeholderAway]) {
        const match = WINNER_MATCH_RE.exec(placeholder);
        expect(match, `QF placeholder "${placeholder}" matches /^Winner Match (\\d+)$/`).not.toBeNull();
        const num = Number(match![1]);
        expect(num).toBeGreaterThanOrEqual(89);
        expect(num).toBeLessThanOrEqual(96);
        referenced.add(num);
      }
    }
    expect(referenced.size).toBe(8);
  });

  it("SF references QF winners (match numbers 97–100) only, with match numbers 101–102", () => {
    expect(SF_PAIRINGS).toHaveLength(2);
    const numbers = SF_PAIRINGS.map((p) => p.matchNumber).sort((a, b) => a - b);
    expect(numbers).toEqual([101, 102]);

    const referenced = new Set<number>();
    for (const entry of SF_PAIRINGS) {
      for (const placeholder of [entry.placeholderHome, entry.placeholderAway]) {
        const match = WINNER_MATCH_RE.exec(placeholder);
        expect(match, `SF placeholder "${placeholder}" matches /^Winner Match (\\d+)$/`).not.toBeNull();
        const num = Number(match![1]);
        expect(num).toBeGreaterThanOrEqual(97);
        expect(num).toBeLessThanOrEqual(100);
        referenced.add(num);
      }
    }
    expect(referenced.size).toBe(4);
  });

  it("third-place playoff is match 103 and references both SF losers (101, 102)", () => {
    expect(THIRD_PLACE_PAIRING.matchNumber).toBe(103);
    const homeMatch = LOSER_MATCH_RE.exec(THIRD_PLACE_PAIRING.placeholderHome);
    const awayMatch = LOSER_MATCH_RE.exec(THIRD_PLACE_PAIRING.placeholderAway);
    expect(homeMatch, "third-place home is Loser Match X").not.toBeNull();
    expect(awayMatch, "third-place away is Loser Match X").not.toBeNull();
    const referenced = new Set([Number(homeMatch![1]), Number(awayMatch![1])]);
    expect(referenced).toEqual(new Set([101, 102]));
  });

  it("final is match 104 and references both SF winners (101, 102)", () => {
    expect(FINAL_PAIRING.matchNumber).toBe(104);
    const homeMatch = WINNER_MATCH_RE.exec(FINAL_PAIRING.placeholderHome);
    const awayMatch = WINNER_MATCH_RE.exec(FINAL_PAIRING.placeholderAway);
    expect(homeMatch, "final home is Winner Match X").not.toBeNull();
    expect(awayMatch, "final away is Winner Match X").not.toBeNull();
    const referenced = new Set([Number(homeMatch![1]), Number(awayMatch![1])]);
    expect(referenced).toEqual(new Set([101, 102]));
  });
});

describe("Aggregate KNOCKOUT_PLACEHOLDERS", () => {
  it("contains exactly 32 entries (16 R32 + 8 R16 + 4 QF + 2 SF + 3rd + Final)", () => {
    expect(KNOCKOUT_PLACEHOLDERS).toHaveLength(16 + 8 + 4 + 2 + 1 + 1);
  });

  it("match numbers are unique and contiguous from 73 to 104", () => {
    const numbers = KNOCKOUT_PLACEHOLDERS.map((p) => p.matchNumber).sort((a, b) => a - b);
    expect(numbers).toEqual(Array.from({ length: 32 }, (_, i) => 73 + i));
    expect(new Set(numbers).size).toBe(numbers.length);
  });

  it("every datetime parses to a valid Date in 2026", () => {
    for (const entry of KNOCKOUT_PLACEHOLDERS) {
      const date = new Date(entry.datetime);
      expect(Number.isNaN(date.getTime()), `match ${entry.matchNumber} datetime ${entry.datetime}`).toBe(false);
      expect(date.getUTCFullYear()).toBe(2026);
    }
  });
});
