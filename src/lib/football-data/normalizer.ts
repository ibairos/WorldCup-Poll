// ─── football-data.org Response Normalizer ──────────────
// Transforms football-data.org responses into clean domain types
// suitable for our DB update logic.
//
// Score mapping (critical):
//   homeScore/awayScore = 90-minute score = score.fullTime (used for prediction scoring)
//   homeExtraTimeScore/awayExtraTimeScore = total after ET = score.extraTime (cumulative, for display)
//   homePenaltyScore/awayPenaltyScore = penalty shootout score (for display)

import type { FdMatch, FdMatchDetail, FdGoal, MatchDuration, MatchWinner, FdSquadPlayer } from "./types";
import type { GoalType, PlayerPosition } from "@prisma/client";

// ─── Normalized result types ────────────────────────────

export type FinalStatus = "FT" | "AET" | "PEN";

export interface NormalizedMatchResult {
  externalMatchId: number;
  status: FinalStatus;
  homeTeam: { tla: string | null; name: string | null; shortName: string | null };
  awayTeam: { tla: string | null; name: string | null; shortName: string | null };
  datetime: Date;
  // 90-minute score (for prediction scoring)
  homeScore: number;
  awayScore: number;
  // Total after extra time (cumulative, null if no ET)
  homeExtraTimeScore: number | null;
  awayExtraTimeScore: number | null;
  // Penalty shootout score (null if no penalties)
  homePenaltyScore: number | null;
  awayPenaltyScore: number | null;
  // Winner indicator from the API ("HOME_TEAM" | "AWAY_TEAM" | "DRAW" | null)
  winner: MatchWinner;
}

export interface NormalizedGoal {
  scorerName: string;
  teamSide: "HOME" | "AWAY" | "UNKNOWN";
  minute: number;
  type: GoalType;
}

// ─── Status classification ──────────────────────────────

export function classifyDuration(duration: MatchDuration): FinalStatus {
  switch (duration) {
    case "REGULAR":
      return "FT";
    case "EXTRA_TIME":
      return "AET";
    case "PENALTY_SHOOTOUT":
      return "PEN";
  }
}

// A match is treated as final only if status === "FINISHED"
export function isFinalMatch(match: { status: string }): boolean {
  return match.status === "FINISHED";
}

// ─── Match normalization ────────────────────────────────

// Works for both list-endpoint matches and detail-endpoint matches.
// extraTime/penalties may be absent on the list endpoint and present on the detail endpoint.
export function normalizeMatchResult(match: FdMatch | FdMatchDetail): NormalizedMatchResult | null {
  if (!isFinalMatch(match)) return null;

  const ft = match.score.fullTime;
  if (ft.home === null || ft.away === null) return null;

  const status = classifyDuration(match.score.duration);

  // 90-minute score is always score.fullTime
  const homeScore = ft.home;
  const awayScore = ft.away;

  // Extra time total (cumulative)
  let homeExtraTimeScore: number | null = null;
  let awayExtraTimeScore: number | null = null;

  if (status === "AET" || status === "PEN") {
    const et = match.score.extraTime;
    if (et && et.home !== null && et.away !== null) {
      homeExtraTimeScore = et.home;
      awayExtraTimeScore = et.away;
    }
  }

  // Penalty shootout scores
  let homePenaltyScore: number | null = null;
  let awayPenaltyScore: number | null = null;

  if (status === "PEN") {
    const pen = match.score.penalties;
    if (pen && pen.home !== null && pen.away !== null) {
      homePenaltyScore = pen.home;
      awayPenaltyScore = pen.away;
    }
  }

  return {
    externalMatchId: match.id,
    status,
    homeTeam: {
      tla: match.homeTeam.tla,
      name: match.homeTeam.name,
      shortName: match.homeTeam.shortName,
    },
    awayTeam: {
      tla: match.awayTeam.tla,
      name: match.awayTeam.name,
      shortName: match.awayTeam.shortName,
    },
    datetime: new Date(match.utcDate),
    homeScore,
    awayScore,
    homeExtraTimeScore,
    awayExtraTimeScore,
    homePenaltyScore,
    awayPenaltyScore,
    winner: match.score.winner,
  };
}

// ─── Goal normalization ─────────────────────────────────

// Maps football-data.org goal types to our GoalType enum.
function mapGoalType(type: FdGoal["type"]): GoalType {
  switch (type) {
    case "REGULAR":
      return "NORMAL";
    case "OWN":
      return "OWN_GOAL";
    case "PENALTY":
      return "PENALTY";
  }
}

// Note: football-data.org's /v4/matches/{id} response does NOT separately list
// penalty-shootout shots. Penalty shootouts are reflected only in
// score.penalties.{home,away}. So we don't generate PENALTY_SHOOTOUT Goal records.
export function normalizeGoals(
  match: FdMatchDetail
): NormalizedGoal[] {
  const goals: NormalizedGoal[] = [];

  for (const goal of match.goals ?? []) {
    if (!goal.scorer.name) continue;

    let teamSide: "HOME" | "AWAY" | "UNKNOWN" = "UNKNOWN";
    if (goal.team.id !== null && match.homeTeam.id !== null && goal.team.id === match.homeTeam.id) {
      teamSide = "HOME";
    } else if (goal.team.id !== null && match.awayTeam.id !== null && goal.team.id === match.awayTeam.id) {
      teamSide = "AWAY";
    }

    goals.push({
      scorerName: goal.scorer.name,
      teamSide,
      minute: goal.minute,
      type: mapGoalType(goal.type),
    });
  }

  return goals;
}

// ─── Squad / Player normalization ───────────────────────

// Map football-data.org's free-form position strings to our coarse PlayerPosition.
// Returns null when the value isn't recognized (caller decides on a default).
export function mapFdPosition(value: string | null | undefined): PlayerPosition | null {
  if (!value) return null;
  const v = value.trim().toLowerCase();

  if (v.includes("goal")) return "GK";
  // Match defenders: "Defence", "Defender", "Centre-Back", "Right-Back", "Left-Back", "Full Back"
  if (v.includes("defence") || v.includes("defender") || v.includes("back")) return "DEF";
  // Match midfielders: "Midfield", "Midfielder", "Defensive Midfield", "Attacking Midfield"
  if (v.includes("midfield")) return "MID";
  // Match forwards: "Offence", "Forward", "Striker", "Centre-Forward", "Winger", "Attacker"
  if (
    v.includes("offence") ||
    v.includes("offense") ||
    v.includes("forward") ||
    v.includes("striker") ||
    v.includes("attack") ||
    v.includes("winger")
  ) return "FWD";

  return null;
}

export interface NormalizedSquadPlayer {
  externalPlayerId: number;
  name: string;
  position: PlayerPosition;
  shirtNumber: number | null;
}

// Normalize a single squad entry. Returns null when we can't determine a name
// (we accept unknown positions by defaulting to MID; we never accept unnamed players).
export function normalizeSquadPlayer(player: FdSquadPlayer): NormalizedSquadPlayer | null {
  if (!player.name?.trim()) return null;
  const position = mapFdPosition(player.position) ?? "MID";
  return {
    externalPlayerId: player.id,
    name: player.name.trim(),
    position,
    shirtNumber: player.shirtNumber ?? null,
  };
}
