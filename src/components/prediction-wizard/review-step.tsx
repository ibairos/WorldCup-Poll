import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { MatchData, PlayerData, MatchScoreEntry } from "./types";

interface ReviewStepProps {
  matches: MatchData[];
  groupMatches: MatchData[];
  knockoutMatches: MatchData[];
  players: PlayerData[];
  matchScores: Record<string, MatchScoreEntry>;
  knockoutAdvancers: Record<string, string>;
  goldenBootPlayerId: string;
  goldenBallPlayerId: string;
  teamName: (teamId: string | null) => string;
  getKnockoutTeamForMatch: (match: MatchData, side: "home" | "away") => string | null;
  onSubmit: () => void;
  isPending: boolean;
}

function getWinner(
  homeTeamId: string,
  awayTeamId: string,
  score: MatchScoreEntry,
  knockoutAdvancers: Record<string, string>,
  matchId: string
): string | null {
  if (score.homeScore > score.awayScore) return homeTeamId;
  if (score.awayScore > score.homeScore) return awayTeamId;
  return knockoutAdvancers[matchId] || null;
}

export function ReviewStep({
  matches,
  groupMatches,
  knockoutMatches,
  players,
  matchScores,
  knockoutAdvancers,
  goldenBootPlayerId,
  goldenBallPlayerId,
  teamName,
  getKnockoutTeamForMatch,
  onSubmit,
  isPending,
}: ReviewStepProps) {
  const filledGroupMatches = groupMatches.filter(
    (m) => matchScores[m.id] !== undefined
  ).length;
  const filledKnockoutMatches = knockoutMatches.filter(
    (m) => matchScores[m.id] !== undefined
  ).length;

  const finalMatch = matches.find((m) => m.stage === "FINAL");
  let champion = "TBD";
  if (finalMatch) {
    const fHome = getKnockoutTeamForMatch(finalMatch, "home");
    const fAway = getKnockoutTeamForMatch(finalMatch, "away");
    if (fHome && fAway && matchScores[finalMatch.id]) {
      const winnerId = getWinner(fHome, fAway, matchScores[finalMatch.id], knockoutAdvancers, finalMatch.id);
      champion = winnerId ? teamName(winnerId) : "TBD";
    }
  }

  const goldenBootPlayer = players.find((p) => p.id === goldenBootPlayerId);
  const goldenBallPlayer = players.find((p) => p.id === goldenBallPlayerId);

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Prediction Summary</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <div className="flex justify-between">
            <span>Group stage matches</span>
            <Badge variant="secondary">{filledGroupMatches}/72</Badge>
          </div>
          <div className="flex justify-between">
            <span>Knockout matches</span>
            <Badge variant="secondary">{filledKnockoutMatches}/32</Badge>
          </div>
          <div className="flex justify-between">
            <span>Champion</span>
            <Badge>{champion}</Badge>
          </div>
          <div className="flex justify-between">
            <span>Golden Boot</span>
            <Badge variant="secondary">
              {goldenBootPlayer ? `${goldenBootPlayer.name} (${goldenBootPlayer.team.code})` : "Not selected"}
            </Badge>
          </div>
          <div className="flex justify-between">
            <span>Golden Ball</span>
            <Badge variant="secondary">
              {goldenBallPlayer ? `${goldenBallPlayer.name} (${goldenBallPlayer.team.code})` : "Not selected"}
            </Badge>
          </div>
        </CardContent>
      </Card>

      <Button
        onClick={onSubmit}
        disabled={isPending}
        className="w-full"
        size="lg"
      >
        {isPending ? (
          <>
            <Loader2 className="mr-2 size-4 animate-spin" />
            Submitting…
          </>
        ) : (
          "Submit All Predictions"
        )}
      </Button>
    </div>
  );
}
