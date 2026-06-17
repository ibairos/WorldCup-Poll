import { describe, expect, it, beforeEach, afterEach } from "vitest";

import {
  STORAGE_SCHEMA_VERSION,
  loadState,
  saveState,
  clearState,
} from "../wizard-storage";
import type { WizardState } from "../types";

// vitest config uses environment: "node", so window.localStorage is not
// available. Install a minimal in-memory shim before each test and tear it
// down after so we don't leak globals between files.

class MemoryStorage {
  private store: Record<string, string> = {};
  getItem(key: string): string | null {
    return Object.prototype.hasOwnProperty.call(this.store, key) ? this.store[key] : null;
  }
  setItem(key: string, value: string): void {
    this.store[key] = value;
  }
  removeItem(key: string): void {
    delete this.store[key];
  }
}

const STORAGE_KEY = "wc2026_wizard_league-1";

let originalWindow: unknown;
let originalLocalStorage: unknown;
let storage: MemoryStorage;

beforeEach(() => {
  originalWindow = (globalThis as Record<string, unknown>).window;
  originalLocalStorage = (globalThis as Record<string, unknown>).localStorage;
  storage = new MemoryStorage();
  (globalThis as Record<string, unknown>).window = {};
  (globalThis as Record<string, unknown>).localStorage = storage;
});

afterEach(() => {
  if (originalWindow === undefined) {
    delete (globalThis as Record<string, unknown>).window;
  } else {
    (globalThis as Record<string, unknown>).window = originalWindow;
  }
  if (originalLocalStorage === undefined) {
    delete (globalThis as Record<string, unknown>).localStorage;
  } else {
    (globalThis as Record<string, unknown>).localStorage = originalLocalStorage;
  }
});

const baseState = (overrides: Partial<WizardState> = {}): WizardState => ({
  competitionId: "comp-1",
  currentStep: 14,
  matchScores: { "match-89": { homeScore: 2, awayScore: 1 } },
  knockoutAdvancers: {},
  touchedMatches: ["match-89"],
  goldenBootPlayerId: "",
  goldenBallPlayerId: "",
  ...overrides,
});

describe("wizard-storage — schema version invalidation", () => {
  it("loadState returns null and removes the key when no schemaVersion is present", () => {
    const stale = baseState();
    storage.setItem(STORAGE_KEY, JSON.stringify(stale));

    const result = loadState("league-1", "comp-1");

    expect(result).toBeNull();
    expect(storage.getItem(STORAGE_KEY)).toBeNull();
  });

  it("loadState returns null and removes the key when schemaVersion is older than current", () => {
    const stale = { ...baseState(), schemaVersion: STORAGE_SCHEMA_VERSION - 1 };
    storage.setItem(STORAGE_KEY, JSON.stringify(stale));

    const result = loadState("league-1", "comp-1");

    expect(result).toBeNull();
    expect(storage.getItem(STORAGE_KEY)).toBeNull();
  });

  it("loadState returns the saved state when schemaVersion matches and competitionId matches", () => {
    const fresh = { ...baseState(), schemaVersion: STORAGE_SCHEMA_VERSION };
    storage.setItem(STORAGE_KEY, JSON.stringify(fresh));

    const result = loadState("league-1", "comp-1");

    expect(result).not.toBeNull();
    expect(result?.competitionId).toBe("comp-1");
    expect(result?.currentStep).toBe(14);
  });

  it("loadState returns null when competitionId differs even with current schemaVersion", () => {
    const fresh = { ...baseState(), schemaVersion: STORAGE_SCHEMA_VERSION };
    storage.setItem(STORAGE_KEY, JSON.stringify(fresh));

    const result = loadState("league-1", "different-comp");

    expect(result).toBeNull();
    expect(storage.getItem(STORAGE_KEY)).toBeNull();
  });
});

describe("wizard-storage — saveState stamps schemaVersion", () => {
  it("saveState always writes the current schemaVersion onto the persisted blob", () => {
    saveState("league-1", baseState());

    const raw = storage.getItem(STORAGE_KEY);
    expect(raw).not.toBeNull();
    const parsed = JSON.parse(raw!);
    expect(parsed.schemaVersion).toBe(STORAGE_SCHEMA_VERSION);
  });

  it("saveState overwrites a stale schemaVersion on the input state", () => {
    saveState("league-1", { ...baseState(), schemaVersion: 1 });

    const raw = storage.getItem(STORAGE_KEY);
    const parsed = JSON.parse(raw!);
    expect(parsed.schemaVersion).toBe(STORAGE_SCHEMA_VERSION);
  });
});

describe("wizard-storage — clearState", () => {
  it("removes the key", () => {
    saveState("league-1", baseState());
    expect(storage.getItem(STORAGE_KEY)).not.toBeNull();

    clearState("league-1");

    expect(storage.getItem(STORAGE_KEY)).toBeNull();
  });
});
