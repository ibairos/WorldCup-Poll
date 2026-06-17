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
  schemaVersion?: number;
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

export const TOTAL_STEPS = 20;

export const STEP_LABEL_KEYS: Record<number, string> = {
  1: "groupA", 2: "groupB", 3: "groupC", 4: "groupD",
  5: "groupE", 6: "groupF", 7: "groupG", 8: "groupH",
  9: "groupI", 10: "groupJ", 11: "groupK", 12: "groupL",
  13: "roundOf32", 14: "roundOf16", 15: "quarterFinals",
  16: "semiFinals", 17: "thirdPlaceAndFinal",
  18: "bracketOverview", 19: "tournamentAwards", 20: "reviewAndSubmit",
};

export const KNOCKOUT_STEP_STAGES: Record<number, string | string[]> = {
  13: "ROUND_OF_32",
  14: "ROUND_OF_16",
  15: "QUARTER_FINAL",
  16: "SEMI_FINAL",
  17: THIRD_PLACE_AND_FINAL,
};
