// ─── API-Football Response Normalizer ───────────────────
// Transforms raw API-Football responses into clean domain types
// suitable for our DB update logic.
//
// Score mapping (critical):
//   homeScore/awayScore = 90-minute score = score.fulltime (used for prediction scoring)
//   homeExtraTimeScore/awayExtraTimeScore = total after ET = fulltime + extratime (for display)
//   homePenaltyScore/awayPenaltyScore = penalty shootout score (for display)

import type { ApiFixture, ApiFixtureEvent } from "./types";
import type { GoalType } from "@prisma/client";

// ─── Normalized result types ────────────────────────────

export type MatchStatus = "FT" | "AET" | "PEN" | "NOT_FINAL";

export interface NormalizedMatchResult {
  fixtureId: number;
  status: MatchStatus;
  homeTeamName: string;
  awayTeamName: string;
  datetime: Date;
  // 90-minute score (for prediction scoring)
  homeScore: number;
  awayScore: number;
  // Total after extra time (for display, null if no ET)
  homeExtraTimeScore: number | null;
  awayExtraTimeScore: number | null;
  // Penalty shootout score (null if no penalties)
  homePenaltyScore: number | null;
  awayPenaltyScore: number | null;
  // Which team won (by API-Football team name)
  winnerTeamName: string | null;
}

export interface NormalizedGoal {
  playerName: string;
  teamName: string;
  minute: number;
  type: GoalType;
}

// ─── Status classification ──────────────────────────────

const FINAL_STATUSES = new Set(["FT", "AET", "PEN"]);

export function classifyStatus(shortStatus: string): MatchStatus {
  if (FINAL_STATUSES.has(shortStatus)) return shortStatus as MatchStatus;
  return "NOT_FINAL";
}

export function isFinalStatus(shortStatus: string): boolean {
  return FINAL_STATUSES.has(shortStatus);
}

// ─── Fixture normalization ──────────────────────────────

export function normalizeFixtureResult(fixture: ApiFixture): NormalizedMatchResult | null {
  const status = classifyStatus(fixture.fixture.status.short);
  if (status === "NOT_FINAL") return null;

  const ft = fixture.score.fulltime;
  if (ft.home === null || ft.away === null) return null;

  // 90-minute score is always score.fulltime
  const homeScore = ft.home;
  const awayScore = ft.away;

  // Extra time total = fulltime + extratime
  let homeExtraTimeScore: number | null = null;
  let awayExtraTimeScore: number | null = null;

  if (status === "AET" || status === "PEN") {
    const et = fixture.score.extratime;
    if (et.home !== null && et.away !== null) {
      homeExtraTimeScore = ft.home + et.home;
      awayExtraTimeScore = ft.away + et.away;
    }
  }

  // Penalty shootout scores
  let homePenaltyScore: number | null = null;
  let awayPenaltyScore: number | null = null;

  if (status === "PEN") {
    const pen = fixture.score.penalty;
    if (pen.home !== null && pen.away !== null) {
      homePenaltyScore = pen.home;
      awayPenaltyScore = pen.away;
    }
  }

  // Determine winner
  let winnerTeamName: string | null = null;
  if (fixture.teams.home.winner === true) {
    winnerTeamName = fixture.teams.home.name;
  } else if (fixture.teams.away.winner === true) {
    winnerTeamName = fixture.teams.away.name;
  }

  return {
    fixtureId: fixture.fixture.id,
    status,
    homeTeamName: fixture.teams.home.name,
    awayTeamName: fixture.teams.away.name,
    datetime: new Date(fixture.fixture.date),
    homeScore,
    awayScore,
    homeExtraTimeScore,
    awayExtraTimeScore,
    homePenaltyScore,
    awayPenaltyScore,
    winnerTeamName,
  };
}

// ─── Event normalization ────────────────────────────────

// Maps API-Football event detail strings to our GoalType enum.
// Only goal events are included; "Missed Penalty" is excluded.
function mapGoalDetail(detail: string): GoalType | null {
  switch (detail) {
    case "Normal Goal":
      return "NORMAL";
    case "Own Goal":
      return "OWN_GOAL";
    case "Penalty":
      return "PENALTY";
    default:
      return null;
  }
}

export function normalizeGoalEvents(
  events: ApiFixtureEvent[],
  matchStatus: MatchStatus
): NormalizedGoal[] {
  const goals: NormalizedGoal[] = [];

  for (const event of events) {
    if (event.type !== "Goal") continue;
    if (!event.player.name) continue;

    // Penalty shootout goals have a specific comment pattern or
    // elapsed time > 120. API-Football marks them with time.elapsed = 121
    // and detail = "Penalty" during shootouts.
    const isPenaltyShootout =
      matchStatus === "PEN" &&
      event.detail === "Penalty" &&
      event.time.elapsed !== null &&
      event.time.elapsed > 120;

    if (isPenaltyShootout) {
      // Individual penalty shootout goal
      goals.push({
        playerName: event.player.name,
        teamName: event.team.name,
        minute: event.time.elapsed ?? 120,
        type: "PENALTY_SHOOTOUT",
      });
      continue;
    }

    // Regular goal (within 90 min or extra time)
    if (event.detail === "Missed Penalty") continue;

    const goalType = mapGoalDetail(event.detail);
    if (!goalType) continue;

    goals.push({
      playerName: event.player.name,
      teamName: event.team.name,
      minute: event.time.elapsed ?? 0,
      type: goalType,
    });
  }

  return goals;
}
