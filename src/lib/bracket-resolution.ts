export interface BracketMatchInput {
  id: string;
  matchNumber: number;
  stage: string;
  homeTeamId: string | null;
  awayTeamId: string | null;
  placeholderHome: string | null;
  placeholderAway: string | null;
}

export interface ScoreEntry {
  homeScore: number;
  awayScore: number;
}

const WINNER_MATCH_RE = /^Winner Match (\d+)$/i;
const LOSER_MATCH_RE = /^Loser Match (\d+)$/i;

const MAX_DEPTH = 10;

/**
 * Pure resolver for the two participants of a knockout match. Used by both the
 * client wizard (to render the bracket / produce predictedHomeTeamId on submit)
 * and the server-side repair script (to detect predictions poisoned by stale
 * client state).
 *
 * Returns null when a participant cannot yet be determined OR when the inputs
 * are inconsistent in a way that suggests stale state — specifically when
 * `knockoutAdvancers[sourceMatch.id]` is set to a teamId that is neither
 * sourceHome nor sourceAway. Treating that as null prevents a phantom team
 * from propagating up the bracket.
 */
export function resolveKnockoutTeam(
  match: BracketMatchInput,
  side: "home" | "away",
  allMatches: BracketMatchInput[],
  matchScores: Record<string, ScoreEntry>,
  knockoutAdvancers: Record<string, string>,
  r32PlaceholderMap: Map<string, string>,
  depth: number = 0,
): string | null {
  if (depth > MAX_DEPTH) return null;

  const placeholder = side === "home" ? match.placeholderHome : match.placeholderAway;

  if (match.stage === "ROUND_OF_32") {
    if (placeholder) {
      return r32PlaceholderMap.get(placeholder) ?? null;
    }
    return side === "home" ? match.homeTeamId : match.awayTeamId;
  }

  if (!placeholder) return null;

  const winnerMatch = WINNER_MATCH_RE.exec(placeholder);
  if (winnerMatch) {
    const matchNum = parseInt(winnerMatch[1]);
    const sourceMatch = allMatches.find((m) => m.matchNumber === matchNum);
    if (!sourceMatch) return null;
    const sourceHome = resolveKnockoutTeam(sourceMatch, "home", allMatches, matchScores, knockoutAdvancers, r32PlaceholderMap, depth + 1);
    const sourceAway = resolveKnockoutTeam(sourceMatch, "away", allMatches, matchScores, knockoutAdvancers, r32PlaceholderMap, depth + 1);
    if (!sourceHome || !sourceAway || !matchScores[sourceMatch.id]) return null;

    const advancer = knockoutAdvancers[sourceMatch.id];
    if (advancer && advancer !== sourceHome && advancer !== sourceAway) {
      return null;
    }

    const { homeScore, awayScore } = matchScores[sourceMatch.id];
    if (homeScore > awayScore) return sourceHome;
    if (awayScore > homeScore) return sourceAway;
    return advancer || null;
  }

  const loserMatch = LOSER_MATCH_RE.exec(placeholder);
  if (loserMatch) {
    const matchNum = parseInt(loserMatch[1]);
    const sourceMatch = allMatches.find((m) => m.matchNumber === matchNum);
    if (!sourceMatch) return null;
    const sourceHome = resolveKnockoutTeam(sourceMatch, "home", allMatches, matchScores, knockoutAdvancers, r32PlaceholderMap, depth + 1);
    const sourceAway = resolveKnockoutTeam(sourceMatch, "away", allMatches, matchScores, knockoutAdvancers, r32PlaceholderMap, depth + 1);
    if (!sourceHome || !sourceAway || !matchScores[sourceMatch.id]) return null;

    const advancer = knockoutAdvancers[sourceMatch.id];
    if (advancer && advancer !== sourceHome && advancer !== sourceAway) {
      return null;
    }

    const { homeScore, awayScore } = matchScores[sourceMatch.id];
    if (homeScore > awayScore) return sourceAway;
    if (awayScore > homeScore) return sourceHome;
    if (advancer === sourceHome) return sourceAway;
    if (advancer === sourceAway) return sourceHome;
    return null;
  }

  return null;
}
