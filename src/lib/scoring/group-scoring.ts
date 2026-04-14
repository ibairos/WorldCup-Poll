import { computeGroupStandingsFromScores, type MatchScore, type TeamGroupStats } from "@/lib/prediction-utils";

function adaptAndComputeStandings(
  matches: { group: string | null; homeTeamId: string | null; awayTeamId: string | null; homeScore: number | null; awayScore: number | null }[]
): Map<string, TeamGroupStats[]> {
  const scores: MatchScore[] = [];
  for (const m of matches) {
    if (!m.group || !m.homeTeamId || !m.awayTeamId || m.homeScore === null || m.awayScore === null) continue;
    scores.push({
      matchId: "",
      homeTeamId: m.homeTeamId,
      awayTeamId: m.awayTeamId,
      homeScore: m.homeScore,
      awayScore: m.awayScore,
      group: m.group,
    });
  }
  return computeGroupStandingsFromScores(scores);
}

export { adaptAndComputeStandings };
