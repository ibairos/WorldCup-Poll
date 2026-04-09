export interface TeamGroupStats {
  teamId: string;
  points: number;
  goalDifference: number;
  goalsScored: number;
}

export interface MatchScore {
  matchId: string;
  homeTeamId: string;
  awayTeamId: string;
  homeScore: number;
  awayScore: number;
  group: string;
}

function sortByStandingCriteria(a: TeamGroupStats, b: TeamGroupStats): number {
  if (b.points !== a.points) return b.points - a.points;
  if (b.goalDifference !== a.goalDifference) return b.goalDifference - a.goalDifference;
  return b.goalsScored - a.goalsScored;
}

export function computeGroupStandingsFromScores(
  scores: MatchScore[]
): Map<string, TeamGroupStats[]> {
  const groupStats = new Map<string, Map<string, TeamGroupStats>>();

  for (const m of scores) {
    if (!groupStats.has(m.group)) groupStats.set(m.group, new Map());
    const stats = groupStats.get(m.group)!;

    for (const teamId of [m.homeTeamId, m.awayTeamId]) {
      if (!stats.has(teamId)) {
        stats.set(teamId, { teamId, points: 0, goalDifference: 0, goalsScored: 0 });
      }
    }

    const home = stats.get(m.homeTeamId)!;
    const away = stats.get(m.awayTeamId)!;

    home.goalsScored += m.homeScore;
    home.goalDifference += m.homeScore - m.awayScore;
    away.goalsScored += m.awayScore;
    away.goalDifference += m.awayScore - m.homeScore;

    if (m.homeScore > m.awayScore) {
      home.points += 3;
    } else if (m.homeScore < m.awayScore) {
      away.points += 3;
    } else {
      home.points += 1;
      away.points += 1;
    }
  }

  const result = new Map<string, TeamGroupStats[]>();
  for (const [group, stats] of groupStats.entries()) {
    result.set(group, Array.from(stats.values()).sort(sortByStandingCriteria));
  }

  return result;
}

export function deriveR32Teams(standings: Map<string, TeamGroupStats[]>): string[] {
  const r32Teams: string[] = [];
  const thirdPlacedTeams: TeamGroupStats[] = [];

  for (const [, groupStandings] of standings.entries()) {
    if (groupStandings.length >= 2) {
      r32Teams.push(groupStandings[0].teamId);
      r32Teams.push(groupStandings[1].teamId);
    }
    if (groupStandings.length >= 3) {
      thirdPlacedTeams.push(groupStandings[2]);
    }
  }

  thirdPlacedTeams.sort(sortByStandingCriteria);
  const best8 = thirdPlacedTeams.slice(0, 8);
  for (const team of best8) {
    r32Teams.push(team.teamId);
  }

  return r32Teams;
}

export function getMatchWinner(
  homeTeamId: string,
  awayTeamId: string,
  homeScore: number,
  awayScore: number
): string {
  if (homeScore > awayScore) return homeTeamId;
  if (awayScore > homeScore) return awayTeamId;
  return homeTeamId;
}

export const GROUPS = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J", "K", "L"] as const;

export const KNOCKOUT_STAGES = [
  "ROUND_OF_32",
  "ROUND_OF_16",
  "QUARTER_FINAL",
  "SEMI_FINAL",
  "THIRD_PLACE",
  "FINAL",
] as const;

export type KnockoutStage = (typeof KNOCKOUT_STAGES)[number];
