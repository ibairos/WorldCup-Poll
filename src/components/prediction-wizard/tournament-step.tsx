import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { getMatchWinner } from "@/lib/prediction-utils";
import { PlayerCombobox } from "./player-combobox";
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
          <Label>Golden Boot (Top Scorer)</Label>
          <PlayerCombobox
            players={players}
            value={goldenBootPlayerId}
            onSelect={(id) => setPlayerPick("goldenBootPlayerId", id)}
            placeholder="Search for a player..."
          />
        </div>

        <div className="space-y-1.5">
          <Label>Golden Ball (Best Player)</Label>
          <PlayerCombobox
            players={players}
            value={goldenBallPlayerId}
            onSelect={(id) => setPlayerPick("goldenBallPlayerId", id)}
            placeholder="Search for a player..."
          />
        </div>
      </div>
    </div>
  );
}
