import { GROUPS, KNOCKOUT_STAGES } from "@/lib/constants";

export { GROUPS, KNOCKOUT_STAGES };

export type KnockoutStage = (typeof KNOCKOUT_STAGES)[number];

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
  awayScore: number,
  homePenalty?: number,
  awayPenalty?: number
): string {
  if (homeScore > awayScore) return homeTeamId;
  if (awayScore > homeScore) return awayTeamId;
  if (homePenalty !== undefined && awayPenalty !== undefined) {
    if (homePenalty > awayPenalty) return homeTeamId;
    if (awayPenalty > homePenalty) return awayTeamId;
  }
  return homeTeamId;
}

export function getMatchLoser(
  homeTeamId: string,
  awayTeamId: string,
  homeScore: number,
  awayScore: number,
  homePenalty?: number,
  awayPenalty?: number
): string {
  const winner = getMatchWinner(homeTeamId, awayTeamId, homeScore, awayScore, homePenalty, awayPenalty);
  return winner === homeTeamId ? awayTeamId : homeTeamId;
}

interface ThirdPlaceTeamWithGroup extends TeamGroupStats {
  group: string;
}

function getQualifyingThirdPlaceGroups(
  standings: Map<string, TeamGroupStats[]>
): ThirdPlaceTeamWithGroup[] {
  const thirdPlaced: ThirdPlaceTeamWithGroup[] = [];

  for (const [group, groupStandings] of standings.entries()) {
    if (groupStandings.length >= 3) {
      thirdPlaced.push({ ...groupStandings[2], group });
    }
  }

  thirdPlaced.sort(sortByStandingCriteria);
  return thirdPlaced.slice(0, 8);
}

function parseThirdPlaceSlotGroups(placeholder: string): string[] {
  const match = /^3rd Group (.+)$/i.exec(placeholder);
  if (!match) return [];
  return match[1].split("/");
}

function assignThirdPlaceToSlots(
  qualifyingGroups: string[],
  slots: { placeholder: string; acceptedGroups: string[] }[]
): Map<string, string> {
  const assignment = new Map<string, string>();
  const usedGroups = new Set<string>();
  const usedSlots = new Set<number>();

  function backtrack(): boolean {
    const nextGroup = qualifyingGroups.find((g) => !usedGroups.has(g));
    if (!nextGroup) return true;

    for (let i = 0; i < slots.length; i++) {
      if (usedSlots.has(i)) continue;
      if (!slots[i].acceptedGroups.includes(nextGroup)) continue;

      usedGroups.add(nextGroup);
      usedSlots.add(i);
      assignment.set(slots[i].placeholder, nextGroup);

      if (backtrack()) return true;

      usedGroups.delete(nextGroup);
      usedSlots.delete(i);
      assignment.delete(slots[i].placeholder);
    }

    return false;
  }

  backtrack();
  return assignment;
}

export function buildR32PlaceholderMapping(
  standings: Map<string, TeamGroupStats[]>,
  r32Matches: { placeholderHome: string | null; placeholderAway: string | null }[]
): Map<string, string> {
  const mapping = new Map<string, string>();

  for (const [group, groupStandings] of standings.entries()) {
    if (groupStandings.length >= 1) {
      mapping.set(`Winner Group ${group}`, groupStandings[0].teamId);
    }
    if (groupStandings.length >= 2) {
      mapping.set(`Runner-up Group ${group}`, groupStandings[1].teamId);
    }
  }

  const qualifyingThirdPlace = getQualifyingThirdPlaceGroups(standings);
  const qualifyingGroups = qualifyingThirdPlace.map((t) => t.group);

  const thirdPlaceGroupMap = new Map<string, string>();
  for (const t of qualifyingThirdPlace) {
    thirdPlaceGroupMap.set(t.group, t.teamId);
  }

  const thirdPlaceSlots: { placeholder: string; acceptedGroups: string[] }[] = [];
  const seenPlaceholders = new Set<string>();

  for (const match of r32Matches) {
    for (const ph of [match.placeholderHome, match.placeholderAway]) {
      if (!ph || seenPlaceholders.has(ph)) continue;
      seenPlaceholders.add(ph);

      const slotGroups = parseThirdPlaceSlotGroups(ph);
      if (slotGroups.length > 0) {
        thirdPlaceSlots.push({ placeholder: ph, acceptedGroups: slotGroups });
      }
    }
  }

  const slotAssignment = assignThirdPlaceToSlots(qualifyingGroups, thirdPlaceSlots);

  for (const [placeholder, assignedGroup] of slotAssignment.entries()) {
    const teamId = thirdPlaceGroupMap.get(assignedGroup);
    if (teamId) {
      mapping.set(placeholder, teamId);
    }
  }

  return mapping;
}
