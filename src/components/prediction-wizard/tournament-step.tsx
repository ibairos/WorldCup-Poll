import { useTranslations } from "next-intl";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { PlayerCombobox } from "./player-combobox";
import type { MatchData, PlayerData, MatchScoreEntry } from "./types";

interface TournamentStepProps {
  matches: MatchData[];
  players: PlayerData[];
  matchScores: Record<string, MatchScoreEntry>;
  knockoutAdvancers: Record<string, string>;
  goldenBootPlayerId: string;
  goldenBallPlayerId: string;
  teamName: (teamId: string | null) => string;
  getKnockoutTeamForMatch: (match: MatchData, side: "home" | "away") => string | null;
  setPlayerPick: (field: "goldenBootPlayerId" | "goldenBallPlayerId", value: string) => void;
  readOnly?: boolean;
}

function getWinner(
  homeTeamId: string, awayTeamId: string, score: MatchScoreEntry,
  knockoutAdvancers: Record<string, string>, matchId: string
): string | null {
  if (score.homeScore > score.awayScore) return homeTeamId;
  if (score.awayScore > score.homeScore) return awayTeamId;
  return knockoutAdvancers[matchId] || null;
}

export function TournamentStep({
  matches, players, matchScores, knockoutAdvancers,
  goldenBootPlayerId, goldenBallPlayerId, teamName, getKnockoutTeamForMatch, setPlayerPick,
  readOnly = false,
}: TournamentStepProps) {
  const t = useTranslations("wizard");
  const tc = useTranslations("common");

  const finalMatch = matches.find((m) => m.stage === "FINAL");
  let champion = tc("tbd");
  if (finalMatch) {
    const fHome = getKnockoutTeamForMatch(finalMatch, "home");
    const fAway = getKnockoutTeamForMatch(finalMatch, "away");
    if (fHome && fAway && matchScores[finalMatch.id]) {
      const winnerId = getWinner(fHome, fAway, matchScores[finalMatch.id], knockoutAdvancers, finalMatch.id);
      champion = winnerId ? teamName(winnerId) : tc("tbd");
    }
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">{t("championAuto")}</CardTitle>
        </CardHeader>
        <CardContent>
          <Badge variant="default" className="text-base">{champion}</Badge>
        </CardContent>
      </Card>

      {readOnly && (
        <div className="rounded-lg border border-muted bg-muted/40 p-3 text-xs text-muted-foreground">
          {t("playerPicksFrozenDuringReentry")}
        </div>
      )}

      <div className="space-y-3">
        <div className="space-y-1.5">
          <Label>{t("goldenBoot")}</Label>
          <PlayerCombobox
            players={players} value={goldenBootPlayerId}
            onSelect={(id) => setPlayerPick("goldenBootPlayerId", id)}
            disabled={readOnly}
          />
        </div>
        <div className="space-y-1.5">
          <Label>{t("goldenBall")}</Label>
          <PlayerCombobox
            players={players} value={goldenBallPlayerId}
            onSelect={(id) => setPlayerPick("goldenBallPlayerId", id)}
            disabled={readOnly}
          />
        </div>
      </div>
    </div>
  );
}
