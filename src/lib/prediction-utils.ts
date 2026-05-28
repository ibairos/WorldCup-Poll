import { GROUPS, KNOCKOUT_STAGES } from "@/lib/constants";
import { FIFA_2026_THIRD_PLACE_LOOKUP } from "@/lib/data/fifa-third-place-slots-2026";

export { GROUPS, KNOCKOUT_STAGES };

export interface TeamGroupStats {
  teamId: string;
  teamCode: string;
  points: number;
  goalDifference: number;
  goalsScored: number;
  goalsAgainst: number;
}

export interface MatchScore {
  matchId: string;
  homeTeamId: string;
  awayTeamId: string;
  homeScore: number;
  awayScore: number;
  group: string;
}

function compareOverall(a: TeamGroupStats, b: TeamGroupStats): number {
  if (b.points !== a.points) return b.points - a.points;
  if (b.goalDifference !== a.goalDifference) return b.goalDifference - a.goalDifference;
  return b.goalsScored - a.goalsScored;
}

function tiedOnOverall(a: TeamGroupStats, b: TeamGroupStats): boolean {
  return (
    a.points === b.points &&
    a.goalDifference === b.goalDifference &&
    a.goalsScored === b.goalsScored
  );
}

function setsEqual(a: Set<string>, b: Set<string>): boolean {
  if (a.size !== b.size) return false;
  for (const x of a) {
    if (!b.has(x)) return false;
  }
  return true;
}

function compareTeamCodeAsc(a: TeamGroupStats, b: TeamGroupStats): number {
  return a.teamCode.localeCompare(b.teamCode);
}

/**
 * Recompute per-team stats restricted to the supplied set of matches.
 * Preserves teamId ↔ teamCode mapping from the input stats.
 */
function recomputeStats(
  matches: MatchScore[],
  teamRefs: { teamId: string; teamCode: string }[]
): TeamGroupStats[] {
  const stats = new Map<string, TeamGroupStats>();
  for (const ref of teamRefs) {
    stats.set(ref.teamId, {
      teamId: ref.teamId,
      teamCode: ref.teamCode,
      points: 0,
      goalDifference: 0,
      goalsScored: 0,
      goalsAgainst: 0,
    });
  }

  for (const m of matches) {
    const home = stats.get(m.homeTeamId);
    const away = stats.get(m.awayTeamId);
    if (!home || !away) continue;

    home.goalsScored += m.homeScore;
    home.goalsAgainst += m.awayScore;
    home.goalDifference += m.homeScore - m.awayScore;
    away.goalsScored += m.awayScore;
    away.goalsAgainst += m.homeScore;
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

  return Array.from(stats.values());
}

/**
 * Resolve a tied subset of teams using FIFA Annex 8 head-to-head tiebreakers.
 *
 * Steps 4–6 (H2H points → H2H GD → H2H GF) are applied by recomputing stats
 * restricted to matches between only the tied teams and re-sorting. If a
 * sub-tie remains we recurse on the still-tied subset.
 *
 * Termination guard: if the new tied set is identical to the previous one
 * (i.e., the H2H pass produced no further differentiation), fall back to
 * alphabetical `teamCode` ascending — our deterministic substitute for fair
 * play points and drawing of lots.
 */
function resolveH2H(
  tied: TeamGroupStats[],
  allMatches: MatchScore[],
  prevTiedSet?: Set<string>
): TeamGroupStats[] {
  const tiedIds = new Set(tied.map((t) => t.teamId));

  // If the tied set didn't change between recursive calls, we're stuck —
  // fall back to alphabetical team code.
  if (prevTiedSet && setsEqual(tiedIds, prevTiedSet)) {
    return [...tied].sort(compareTeamCodeAsc);
  }

  const subMatches = allMatches.filter(
    (m) => tiedIds.has(m.homeTeamId) && tiedIds.has(m.awayTeamId)
  );
  const subStats = recomputeStats(
    subMatches,
    tied.map((t) => ({ teamId: t.teamId, teamCode: t.teamCode }))
  );

  // Apply 4–6: sort the H2H sub-stats by overall (which here means H2H
  // points → H2H GD → H2H GF).
  const subSorted = [...subStats].sort(compareOverall);

  // Walk the sub-sorted list and recurse on any remaining run of ties.
  const result: TeamGroupStats[] = [];
  // Map back from the H2H sub-stats to the original (full-group) stats so
  // the caller's standings retain overall numbers.
  const originalById = new Map(tied.map((t) => [t.teamId, t]));

  let i = 0;
  while (i < subSorted.length) {
    let j = i + 1;
    while (j < subSorted.length && tiedOnOverall(subSorted[j - 1], subSorted[j])) j++;

    if (j - i === 1) {
      result.push(originalById.get(subSorted[i].teamId)!);
    } else {
      const stillTied = subSorted
        .slice(i, j)
        .map((s) => originalById.get(s.teamId)!);
      result.push(...resolveH2H(stillTied, allMatches, tiedIds));
    }
    i = j;
  }

  return result;
}

/**
 * Sort group standings using FIFA Annex 8 tiebreakers:
 *
 *   1. Points (overall)
 *   2. Goal difference (overall)
 *   3. Goals scored (overall)
 *   4. Points (head-to-head among tied teams)
 *   5. Goal difference (head-to-head only)
 *   6. Goals scored (head-to-head only)
 *   7. (skipped — not modeled) Fair play points
 *   8. Alphabetical team code (deterministic substitute for "drawing of lots")
 *
 * H2H is applied partition-and-recurse: identify runs of teams tied on
 * overall stats, recompute stats restricted to matches between those teams,
 * sort the sub-stats, and recurse if a sub-tie remains. A termination guard
 * inside `resolveH2H` falls back to alphabetical team code if a recursive
 * step doesn't shrink the tied set.
 */
export function sortStandingsWithTiebreakers(
  stats: TeamGroupStats[],
  groupMatches: MatchScore[]
): TeamGroupStats[] {
  // Step 1–3: sort by overall points → GD → GF.
  const sorted = [...stats].sort(compareOverall);

  // Step 4–8: partition into runs of teams tied on overall, recurse via
  // resolveH2H on each run.
  const result: TeamGroupStats[] = [];
  let i = 0;
  while (i < sorted.length) {
    let j = i + 1;
    while (j < sorted.length && tiedOnOverall(sorted[j - 1], sorted[j])) j++;

    if (j - i === 1) {
      result.push(sorted[i]);
    } else {
      const tied = sorted.slice(i, j);
      result.push(...resolveH2H(tied, groupMatches));
    }
    i = j;
  }

  return result;
}

export function computeGroupStandingsFromScores(
  scores: MatchScore[],
  teamCodeById: Map<string, string>
): Map<string, TeamGroupStats[]> {
  const groupStats = new Map<string, Map<string, TeamGroupStats>>();
  const matchesByGroup = new Map<string, MatchScore[]>();

  for (const m of scores) {
    if (!groupStats.has(m.group)) groupStats.set(m.group, new Map());
    if (!matchesByGroup.has(m.group)) matchesByGroup.set(m.group, []);
    matchesByGroup.get(m.group)!.push(m);
    const stats = groupStats.get(m.group)!;

    for (const teamId of [m.homeTeamId, m.awayTeamId]) {
      if (!stats.has(teamId)) {
        stats.set(teamId, {
          teamId,
          teamCode: teamCodeById.get(teamId) ?? teamId,
          points: 0,
          goalDifference: 0,
          goalsScored: 0,
          goalsAgainst: 0,
        });
      }
    }

    const home = stats.get(m.homeTeamId)!;
    const away = stats.get(m.awayTeamId)!;

    home.goalsScored += m.homeScore;
    home.goalsAgainst += m.awayScore;
    home.goalDifference += m.homeScore - m.awayScore;
    away.goalsScored += m.awayScore;
    away.goalsAgainst += m.homeScore;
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
    const groupMatches = matchesByGroup.get(group) ?? [];
    result.set(
      group,
      sortStandingsWithTiebreakers(Array.from(stats.values()), groupMatches)
    );
  }

  return result;
}

export function deriveR32Teams(
  standings: Map<string, TeamGroupStats[]>,
  thirdPlaceSlotCount?: number
): string[] {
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

  // For the cross-group ranking of 3rd-placed teams we don't have inter-group
  // H2H matches, so the FIFA chain reduces to overall stats then teamCode.
  thirdPlacedTeams.sort((a, b) => {
    const overall = compareOverall(a, b);
    if (overall !== 0) return overall;
    return compareTeamCodeAsc(a, b);
  });
  const qualifyCount = thirdPlaceSlotCount ?? thirdPlacedTeams.length;
  const bestThirds = thirdPlacedTeams.slice(0, qualifyCount);
  for (const team of bestThirds) {
    r32Teams.push(team.teamId);
  }

  return r32Teams;
}

interface ThirdPlaceTeamWithGroup extends TeamGroupStats {
  group: string;
}

function getQualifyingThirdPlaceGroups(
  standings: Map<string, TeamGroupStats[]>,
  slotCount: number
): ThirdPlaceTeamWithGroup[] {
  const thirdPlaced: ThirdPlaceTeamWithGroup[] = [];

  for (const [group, groupStandings] of standings.entries()) {
    if (groupStandings.length >= 3) {
      thirdPlaced.push({ ...groupStandings[2], group });
    }
  }

  thirdPlaced.sort((a, b) => {
    const overall = compareOverall(a, b);
    if (overall !== 0) return overall;
    return compareTeamCodeAsc(a, b);
  });
  return thirdPlaced.slice(0, slotCount);
}

function parseThirdPlaceSlotGroups(placeholder: string): string[] {
  const match = /^3rd Group (.+)$/i.exec(placeholder);
  if (!match) return [];
  return match[1].split("/");
}

/**
 * Count how many R32 placeholder slots reference a third-placed group
 * (i.e. start with `"3rd Group "`). Used to size the qualifying-thirds set
 * passed into `deriveR32Teams`. The FIFA 2026 bracket has 8 such slots.
 */
export function countThirdPlaceSlotsFromMatches(
  r32Matches: { placeholderHome: string | null; placeholderAway: string | null }[]
): number {
  let n = 0;
  for (const m of r32Matches) {
    if (/^3rd Group /i.test(m.placeholderHome ?? "")) n++;
    if (/^3rd Group /i.test(m.placeholderAway ?? "")) n++;
  }
  return n;
}

/**
 * Deterministic backtracking fallback used when the FIFA Annex C lookup
 * doesn't have an entry for the qualifying-groups key. Walks groups in the
 * supplied (Phase-3-canonical) order and slots in their input order, picking
 * the first valid assignment found. Returns an empty `Map` if no valid
 * assignment exists; the caller is responsible for warning in that case.
 */
function backtrackAssignment(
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

/**
 * Map each R32 third-place slot placeholder to a qualifying group letter.
 *
 * 1. Build a canonical lookup key by alphabetically sorting the qualifying
 *    group letters and concatenating them (e.g. `["C", "A", "B"] →
 *    `"ABC"`).
 * 2. If `FIFA_2026_THIRD_PLACE_LOOKUP` has an entry for that key, use it
 *    verbatim — only retaining placeholders that actually appear in the
 *    supplied `slots`.
 * 3. Otherwise fall back to the deterministic backtracking algorithm. After
 *    Phase 3 the input `qualifyingGroups` order is canonical, so the
 *    fallback is itself deterministic.
 */
export function assignThirdPlaceToSlots(
  qualifyingGroups: string[],
  slots: { placeholder: string; acceptedGroups: string[] }[]
): Map<string, string> {
  const lookupKey = [...qualifyingGroups].sort().join("");
  const fifaEntry = FIFA_2026_THIRD_PLACE_LOOKUP.get(lookupKey);
  if (fifaEntry) {
    const out = new Map<string, string>();
    for (const slot of slots) {
      const assignedGroup = fifaEntry[slot.placeholder];
      if (assignedGroup) out.set(slot.placeholder, assignedGroup);
    }
    return out;
  }

  return backtrackAssignment(qualifyingGroups, slots);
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

  const qualifyingThirdPlace = getQualifyingThirdPlaceGroups(standings, thirdPlaceSlots.length);
  const qualifyingGroups = qualifyingThirdPlace.map((t) => t.group);

  const thirdPlaceGroupMap = new Map<string, string>();
  for (const t of qualifyingThirdPlace) {
    thirdPlaceGroupMap.set(t.group, t.teamId);
  }

  const slotAssignment = assignThirdPlaceToSlots(qualifyingGroups, thirdPlaceSlots);

  if (slotAssignment.size < thirdPlaceSlots.length && qualifyingGroups.length === thirdPlaceSlots.length) {
    console.warn(
      `Third-place slot assignment incomplete: ${slotAssignment.size}/${thirdPlaceSlots.length} slots filled.`,
      `Qualifying groups: ${qualifyingGroups.join(", ")}`
    );
  }

  for (const [placeholder, assignedGroup] of slotAssignment.entries()) {
    const teamId = thirdPlaceGroupMap.get(assignedGroup);
    if (teamId) {
      mapping.set(placeholder, teamId);
    }
  }

  return mapping;
}
