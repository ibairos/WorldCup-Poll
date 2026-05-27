// ─── football-data.org v4 Response Types ────────────────
// Typed representations of the football-data.org JSON responses.
// Only the fields we consume are declared; unknown fields are ignored.
// Reference: https://www.football-data.org/documentation/api

// ─── Matches list endpoint (/v4/competitions/{code}/matches) ───

export type MatchStatus =
  | "SCHEDULED"
  | "TIMED"
  | "IN_PLAY"
  | "PAUSED"
  | "EXTRA_TIME"
  | "PENALTY_SHOOTOUT"
  | "FINISHED"
  | "SUSPENDED"
  | "POSTPONED"
  | "CANCELLED"
  | "AWARDED";

export type MatchDuration = "REGULAR" | "EXTRA_TIME" | "PENALTY_SHOOTOUT";

export type MatchWinner = "HOME_TEAM" | "AWAY_TEAM" | "DRAW" | null;

export interface FdMatch {
  id: number;
  utcDate: string;
  status: MatchStatus;
  matchday: number | null;
  stage: string;
  group: string | null;
  homeTeam: { id: number | null; name: string | null; shortName: string | null; tla: string | null };
  awayTeam: { id: number | null; name: string | null; shortName: string | null; tla: string | null };
  score: {
    winner: MatchWinner;
    duration: MatchDuration;
    fullTime: { home: number | null; away: number | null };
    halfTime: { home: number | null; away: number | null };
    // Some responses also include extraTime / penalties at this level
    extraTime?: { home: number | null; away: number | null };
    penalties?: { home: number | null; away: number | null };
  };
  competition?: { code: string; name: string };
  season?: { id: number; startDate: string; endDate: string };
}

export interface FdMatchesResponse {
  count: number;
  matches: FdMatch[];
}

// ─── Single match endpoint (/v4/matches/{id}) — includes goals ───

export interface FdGoal {
  minute: number;
  injuryTime: number | null;
  type: "REGULAR" | "OWN" | "PENALTY";
  team: { id: number | null; name: string | null };
  scorer: { id: number | null; name: string | null };
  assist: { id: number | null; name: string | null } | null;
  score: {
    home: number;
    away: number;
  };
}

export interface FdMatchDetail extends FdMatch {
  goals: FdGoal[];
  // /v4/matches/{id} returns score with extraTime / penalties populated when applicable
  score: FdMatch["score"] & {
    extraTime: { home: number | null; away: number | null };
    penalties: { home: number | null; away: number | null };
  };
}

// ─── Competition teams endpoint (/v4/competitions/{code}/teams) — includes squads ───

// football-data.org position values seen in the wild:
//   "Goalkeeper", "Defence", "Midfield", "Offence"
// Older feeds may return more granular values like "Centre-Back", "Right-Back",
// "Defensive Midfield", "Centre-Forward", etc. The normalizer maps them all to
// our coarse-grained PlayerPosition enum.
export interface FdSquadPlayer {
  id: number;
  name: string;
  position: string | null;
  dateOfBirth: string | null;
  nationality: string | null;
  shirtNumber?: number | null; // not always populated on the free tier
}

export interface FdTeamWithSquad {
  id: number;
  name: string;
  shortName: string | null;
  tla: string | null;
  squad: FdSquadPlayer[];
}

export interface FdCompetitionTeamsResponse {
  count: number;
  teams: FdTeamWithSquad[];
}
