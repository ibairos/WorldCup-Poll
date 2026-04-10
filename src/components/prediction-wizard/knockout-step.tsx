import { MatchScoreInput } from "./match-score-input";
import { THIRD_PLACE_AND_FINAL } from "./types";
import type { MatchData, MatchScoreEntry } from "./types";

interface KnockoutStepProps {
  stage: string;
  knockoutMatches: MatchData[];
  matchScores: Record<string, MatchScoreEntry>;
  teamName: (teamId: string | null) => string;
  getKnockoutTeamForMatch: (match: MatchData, side: "home" | "away") => string | null;
  updateMatchScore: (matchId: string, homeScore: number, awayScore: number, homePenalty?: number, awayPenalty?: number) => void;
}

export function KnockoutStep({
  stage,
  knockoutMatches,
  matchScores,
  teamName,
  getKnockoutTeamForMatch,
  updateMatchScore,
}: KnockoutStepProps) {
  const stageMatches = knockoutMatches.filter((m) => {
    if (stage === THIRD_PLACE_AND_FINAL) {
      return m.stage === "THIRD_PLACE" || m.stage === "FINAL";
    }
    return m.stage === stage;
  });

  return (
    <div className="space-y-3">
      {stageMatches.map((match) => {
        const homeTeamId = getKnockoutTeamForMatch(match, "home");
        const awayTeamId = getKnockoutTeamForMatch(match, "away");

        const homeLabel = homeTeamId
          ? teamName(homeTeamId)
          : (match.placeholderHome ?? "TBD");
        const awayLabel = awayTeamId
          ? teamName(awayTeamId)
          : (match.placeholderAway ?? "TBD");

        const canPredict = !!homeTeamId && !!awayTeamId;
        const scoreEntry = matchScores[match.id];

        return (
          <div key={match.id}>
            {match.stage === "FINAL" && stageMatches.length > 1 && (
              <p className="mb-2 text-sm font-semibold">Final</p>
            )}
            {match.stage === "THIRD_PLACE" && (
              <p className="mb-2 text-sm font-semibold">3rd Place</p>
            )}
            <MatchScoreInput
              homeLabel={homeLabel}
              awayLabel={awayLabel}
              homeScore={scoreEntry?.homeScore ?? 0}
              awayScore={scoreEntry?.awayScore ?? 0}
              homePenalty={scoreEntry?.homePenalty}
              awayPenalty={scoreEntry?.awayPenalty}
              isKnockout={true}
              onChange={(h, a, hp, ap) => updateMatchScore(match.id, h, a, hp, ap)}
              disabled={!canPredict}
            />
          </div>
        );
      })}
    </div>
  );
}
