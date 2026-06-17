import type { WizardState } from "./types";

const STORAGE_KEY_PREFIX = "wc2026_wizard_";

/**
 * Bumped to 2 on 2026-06-17 to invalidate every saved blob written before the
 * bracket-wiring fix (commit 0aebf83). Pre-fix blobs key matchScores/
 * knockoutAdvancers by the immutable Match.id but the underlying placeholders
 * have since changed, so the entries point at different matchups now. Bumping
 * forces re-hydration from the (post-remediation) DB state.
 */
export const STORAGE_SCHEMA_VERSION = 2;

export function loadState(leagueId: string, competitionId?: string): WizardState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(`${STORAGE_KEY_PREFIX}${leagueId}`);
    if (!raw) return null;
    const parsed: WizardState = JSON.parse(raw);
    if (parsed.schemaVersion !== STORAGE_SCHEMA_VERSION) {
      localStorage.removeItem(`${STORAGE_KEY_PREFIX}${leagueId}`);
      return null;
    }
    if (competitionId && parsed.competitionId && parsed.competitionId !== competitionId) {
      localStorage.removeItem(`${STORAGE_KEY_PREFIX}${leagueId}`);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveState(leagueId: string, state: WizardState) {
  if (typeof window === "undefined") return;
  try {
    const stamped: WizardState = { ...state, schemaVersion: STORAGE_SCHEMA_VERSION };
    localStorage.setItem(`${STORAGE_KEY_PREFIX}${leagueId}`, JSON.stringify(stamped));
  } catch {}
}

export function clearState(leagueId: string) {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(`${STORAGE_KEY_PREFIX}${leagueId}`);
  } catch {}
}
