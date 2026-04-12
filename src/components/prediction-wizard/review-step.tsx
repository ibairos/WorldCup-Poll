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
  touchedMatches: string[];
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
  touchedMatches,
  goldenBootPlayerId,
  goldenBallPlayerId,
  teamName,
  getKnockoutTeamForMatch,
  onSubmit,
  isPending,
}: ReviewStepProps) {
  const touchedSet = new Set(touchedMatches);
  const touchedGroupCount = groupMatches.filter((m) => touchedSet.has(m.id)).length;
  const touchedKnockoutCount = knockoutMatches.filter((m) => touchedSet.has(m.id)).length;
  const totalTouched = touchedGroupCount + touchedKnockoutCount;
  const totalMatches = groupMatches.length + knockoutMatches.length;

  const knockoutDrawsMissingAdvancer = knockoutMatches.filter((m) => {
    const score = matchScores[m.id];
    if (!score || !touchedSet.has(m.id)) return false;
    const home = getKnockoutTeamForMatch(m, "home");
    const away = getKnockoutTeamForMatch(m, "away");
    if (!home || !away) return false;
    return score.homeScore === score.awayScore && !knockoutAdvancers[m.id];
  });

  const canSubmit = totalTouched >= totalMatches && knockoutDrawsMissingAdvancer.length === 0;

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
      {totalTouched < totalMatches && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
          <strong>Incomplete:</strong> {totalMatches - totalTouched} of {totalMatches} matches
          still need scores. Fill in all match predictions before submitting.
        </div>
      )}

      {knockoutDrawsMissingAdvancer.length > 0 && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-700 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-400">
          <strong>Penalty picks needed:</strong> {knockoutDrawsMissingAdvancer.length} knockout{" "}
          {knockoutDrawsMissingAdvancer.length === 1 ? "match is" : "matches are"} drawn but no
          penalty winner has been selected. Go back and pick who advances.
        </div>
      )}

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Prediction Summary</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <div className="flex justify-between">
            <span>Group stage matches</span>
            <Badge variant={touchedGroupCount < groupMatches.length ? "outline" : "secondary"}>
              {touchedGroupCount}/{groupMatches.length} filled
            </Badge>
          </div>
          <div className="flex justify-between">
            <span>Knockout matches</span>
            <Badge variant={touchedKnockoutCount < knockoutMatches.length ? "outline" : "secondary"}>
              {touchedKnockoutCount}/{knockoutMatches.length} filled
            </Badge>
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
        disabled={isPending || !canSubmit}
        className="w-full"
        size="lg"
      >
        {isPending ? (
          <>
            <Loader2 className="mr-2 size-4 animate-spin" />
            Submitting…
          </>
        ) : totalTouched < totalMatches ? (
          `Complete all matches to submit (${totalTouched}/${totalMatches})`
        ) : knockoutDrawsMissingAdvancer.length > 0 ? (
          `Pick penalty winners for ${knockoutDrawsMissingAdvancer.length} drawn match${knockoutDrawsMissingAdvancer.length === 1 ? "" : "es"}`
        ) : (
          "Submit All Predictions"
        )}
      </Button>
    </div>
  );
}
