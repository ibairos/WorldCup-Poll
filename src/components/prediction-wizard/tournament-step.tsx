import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { getMatchWinner } from "@/lib/prediction-utils";
import type { MatchData, PlayerData, MatchScoreEntry } from "./types";

interface TournamentStepProps {
  matches: MatchData[];
  players: PlayerData[];
  matchScores: Record<string, MatchScoreEntry>;
  goldenBootPlayerId: string;
  goldenBallPlayerId: string;
  teamName: (teamId: string | null) => string;
  getKnockoutTeamForMatch: (match: MatchData, side: "home" | "away") => string | null;
  setPlayerPick: (field: "goldenBootPlayerId" | "goldenBallPlayerId", value: string) => void;
}

export function TournamentStep({
  matches,
  players,
  matchScores,
  goldenBootPlayerId,
  goldenBallPlayerId,
  teamName,
  getKnockoutTeamForMatch,
  setPlayerPick,
}: TournamentStepProps) {
  const finalMatch = matches.find((m) => m.stage === "FINAL");
  let champion = "TBD";
  if (finalMatch) {
    const fHome = getKnockoutTeamForMatch(finalMatch, "home");
    const fAway = getKnockoutTeamForMatch(finalMatch, "away");
    if (fHome && fAway && matchScores[finalMatch.id]) {
      const { homeScore, awayScore, homePenalty, awayPenalty } = matchScores[finalMatch.id];
      champion = teamName(
        getMatchWinner(fHome, fAway, homeScore, awayScore, homePenalty, awayPenalty)
      );
    }
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Champion (auto-derived from Final)</CardTitle>
        </CardHeader>
        <CardContent>
          <Badge variant="default" className="text-base">{champion}</Badge>
        </CardContent>
      </Card>

      <div className="space-y-3">
        <div className="space-y-1.5">
          <Label htmlFor="goldenBoot">Golden Boot (Top Scorer)</Label>
          <select
            id="goldenBoot"
            value={goldenBootPlayerId}
            onChange={(e) => setPlayerPick("goldenBootPlayerId", e.target.value)}
            className="flex h-8 w-full rounded-lg border border-input bg-background px-3 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <option value="">Select a player...</option>
            {players.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.team.code})
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="goldenBall">Golden Ball (Best Player)</Label>
          <select
            id="goldenBall"
            value={goldenBallPlayerId}
            onChange={(e) => setPlayerPick("goldenBallPlayerId", e.target.value)}
            className="flex h-8 w-full rounded-lg border border-input bg-background px-3 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <option value="">Select a player...</option>
            {players.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.team.code})
              </option>
            ))}
          </select>
        </div>
      </div>
    </div>
  );
}
