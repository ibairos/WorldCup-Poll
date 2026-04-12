export interface MatchData {
  id: string;
  matchNumber: number;
  stage: string;
  group: string | null;
  homeTeamId: string | null;
  awayTeamId: string | null;
  placeholderHome: string | null;
  placeholderAway: string | null;
  homeTeam: { id: string; name: string; code: string; group: string } | null;
  awayTeam: { id: string; name: string; code: string; group: string } | null;
}

export interface TeamData {
  id: string;
  name: string;
  code: string;
  group: string;
}

export interface PlayerData {
  id: string;
  name: string;
  position: string;
  number: number;
  teamId: string;
  team: { name: string; code: string };
}

export interface MatchScoreEntry {
  homeScore: number;
  awayScore: number;
}

export interface WizardState {
  competitionId?: string;
  currentStep: number;
  matchScores: Record<string, MatchScoreEntry>;
  knockoutAdvancers: Record<string, string>;
  touchedMatches: string[];
  goldenBootPlayerId: string;
  goldenBallPlayerId: string;
}

export interface InitialPrediction {
  matchScores: Record<string, MatchScoreEntry>;
  knockoutAdvancers: Record<string, string>;
  goldenBootPlayerId: string;
  goldenBallPlayerId: string;
}

export const THIRD_PLACE_AND_FINAL = "THIRD_PLACE_AND_FINAL";

export const TOTAL_STEPS = 19;

export function getStepLabel(step: number): string {
  if (step >= 1 && step <= 12) {
    const groups = "ABCDEFGHIJKL";
    return `Group ${groups[step - 1]}`;
  }
  switch (step) {
    case 13: return "Round of 32";
    case 14: return "Round of 16";
    case 15: return "Quarter-Finals";
    case 16: return "Semi-Finals";
    case 17: return "3rd Place & Final";
    case 18: return "Tournament Awards";
    case 19: return "Review & Submit";
    default: return `Step ${step}`;
  }
}
