"use client";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { MatchScoreInput } from "./match-score-input";
import { THIRD_PLACE_AND_FINAL } from "./types";
import type { MatchData, MatchScoreEntry } from "./types";

interface KnockoutStepProps {
  stage: string;
  knockoutMatches: MatchData[];
  matchScores: Record<string, MatchScoreEntry>;
  knockoutAdvancers: Record<string, string>;
  teamName: (teamId: string | null) => string;
  getKnockoutTeamForMatch: (match: MatchData, side: "home" | "away") => string | null;
  updateMatchScore: (matchId: string, homeScore: number, awayScore: number) => void;
  setKnockoutAdvancer: (matchId: string, teamId: string) => void;
}

export function KnockoutStep({
  stage,
  knockoutMatches,
  matchScores,
  knockoutAdvancers,
  teamName,
  getKnockoutTeamForMatch,
  updateMatchScore,
  setKnockoutAdvancer,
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
        const isDraw = canPredict && scoreEntry && scoreEntry.homeScore === scoreEntry.awayScore;
        const currentAdvancer = knockoutAdvancers[match.id];

        return (
          <div key={match.id} className="space-y-1.5">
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
              onChange={(h, a) => updateMatchScore(match.id, h, a)}
              disabled={!canPredict}
            />

            {isDraw && homeTeamId && awayTeamId && (
              <div className="flex flex-col items-center gap-1.5">
                <Badge variant="outline" className="text-xs text-amber-600 border-amber-300">
                  Draw — who advances on penalties?
                </Badge>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant={currentAdvancer === homeTeamId ? "default" : "outline"}
                    onClick={() => setKnockoutAdvancer(match.id, homeTeamId)}
                    className="min-w-[4rem]"
                  >
                    {teamName(homeTeamId)}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={currentAdvancer === awayTeamId ? "default" : "outline"}
                    onClick={() => setKnockoutAdvancer(match.id, awayTeamId)}
                    className="min-w-[4rem]"
                  >
                    {teamName(awayTeamId)}
                  </Button>
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
