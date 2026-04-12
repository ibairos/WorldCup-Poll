import type { WizardState } from "./types";

const STORAGE_KEY_PREFIX = "wc2026_wizard_";

export function loadState(leagueId: string, competitionId?: string): WizardState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(`${STORAGE_KEY_PREFIX}${leagueId}`);
    if (!raw) return null;
    const parsed: WizardState = JSON.parse(raw);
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
    localStorage.setItem(`${STORAGE_KEY_PREFIX}${leagueId}`, JSON.stringify(state));
  } catch {}
}

export function clearState(leagueId: string) {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(`${STORAGE_KEY_PREFIX}${leagueId}`);
  } catch {}
}
