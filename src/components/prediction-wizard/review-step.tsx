import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { teamDisplayName } from "@/lib/team-display";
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
  homeTeamId: string, awayTeamId: string, score: MatchScoreEntry,
  knockoutAdvancers: Record<string, string>, matchId: string
): string | null {
  if (score.homeScore > score.awayScore) return homeTeamId;
  if (score.awayScore > score.homeScore) return awayTeamId;
  return knockoutAdvancers[matchId] || null;
}

export function ReviewStep({
  matches, groupMatches, knockoutMatches, players, matchScores, knockoutAdvancers,
  touchedMatches, goldenBootPlayerId, goldenBallPlayerId, teamName,
  getKnockoutTeamForMatch, onSubmit, isPending,
}: ReviewStepProps) {
  const t = useTranslations("wizard");
  const tc = useTranslations("common");
  const tTeams = useTranslations("teams");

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
  let champion = tc("tbd");
  let runnerUp = tc("tbd");
  if (finalMatch) {
    const fHome = getKnockoutTeamForMatch(finalMatch, "home");
    const fAway = getKnockoutTeamForMatch(finalMatch, "away");
    if (fHome && fAway && matchScores[finalMatch.id]) {
      const winnerId = getWinner(fHome, fAway, matchScores[finalMatch.id], knockoutAdvancers, finalMatch.id);
      champion = winnerId ? teamName(winnerId) : tc("tbd");
      const loserId = winnerId === fHome ? fAway : winnerId === fAway ? fHome : null;
      runnerUp = loserId ? teamName(loserId) : tc("tbd");
    }
  }

  const thirdPlaceMatch = matches.find((m) => m.stage === "THIRD_PLACE");
  let thirdPlace = tc("tbd");
  if (thirdPlaceMatch) {
    const tpHome = getKnockoutTeamForMatch(thirdPlaceMatch, "home");
    const tpAway = getKnockoutTeamForMatch(thirdPlaceMatch, "away");
    if (tpHome && tpAway && matchScores[thirdPlaceMatch.id]) {
      const winnerId = getWinner(tpHome, tpAway, matchScores[thirdPlaceMatch.id], knockoutAdvancers, thirdPlaceMatch.id);
      thirdPlace = winnerId ? teamName(winnerId) : tc("tbd");
    }
  }

  const goldenBootPlayer = players.find((p) => p.id === goldenBootPlayerId);
  const goldenBallPlayer = players.find((p) => p.id === goldenBallPlayerId);

  return (
    <div className="space-y-4">
      {totalTouched < totalMatches && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
          <strong>{t("incomplete")}</strong> {t("incompleteDetail", { remaining: totalMatches - totalTouched, total: totalMatches })}
        </div>
      )}

      {knockoutDrawsMissingAdvancer.length > 0 && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-700 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-400">
          <strong>{t("advancementPicksNeeded")}</strong>{" "}
          {knockoutDrawsMissingAdvancer.length === 1
            ? t("advancementPicksDetailSingular", { count: knockoutDrawsMissingAdvancer.length })
            : t("advancementPicksDetailPlural", { count: knockoutDrawsMissingAdvancer.length })}
        </div>
      )}

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">{t("predictionSummary")}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <div className="flex justify-between">
            <span>{t("groupStageMatches")}</span>
            <Badge variant={touchedGroupCount < groupMatches.length ? "outline" : "secondary"}>
              {touchedGroupCount}/{groupMatches.length}
            </Badge>
          </div>
          <div className="flex justify-between">
            <span>{t("knockoutMatches")}</span>
            <Badge variant={touchedKnockoutCount < knockoutMatches.length ? "outline" : "secondary"}>
              {touchedKnockoutCount}/{knockoutMatches.length}
            </Badge>
          </div>
          <div className="flex justify-between">
            <span>{t("champion")}</span>
            <Badge>{champion}</Badge>
          </div>
          <div className="flex justify-between">
            <span>{t("runnerUpLabel")}</span>
            <Badge variant="secondary">{runnerUp}</Badge>
          </div>
          <div className="flex justify-between">
            <span>{t("thirdPlaceLabel")}</span>
            <Badge variant="secondary">{thirdPlace}</Badge>
          </div>
          <div className="flex justify-between">
            <span>{t("goldenBootLabel")}</span>
            <Badge variant="secondary">
              {goldenBootPlayer ? `${goldenBootPlayer.name} (${teamDisplayName(tTeams(goldenBootPlayer.team.code), goldenBootPlayer.team.code)})` : t("notSelected")}
            </Badge>
          </div>
          <div className="flex justify-between">
            <span>{t("goldenBallLabel")}</span>
            <Badge variant="secondary">
              {goldenBallPlayer ? `${goldenBallPlayer.name} (${teamDisplayName(tTeams(goldenBallPlayer.team.code), goldenBallPlayer.team.code)})` : t("notSelected")}
            </Badge>
          </div>
        </CardContent>
      </Card>

      <Button onClick={onSubmit} disabled={isPending || !canSubmit} className="w-full" size="lg">
        {isPending ? (
          <><Loader2 className="mr-2 size-4 animate-spin" />{t("submitting")}</>
        ) : totalTouched < totalMatches ? (
          t("completeToSubmit", { count: totalTouched, total: totalMatches })
        ) : knockoutDrawsMissingAdvancer.length > 0 ? (
          knockoutDrawsMissingAdvancer.length === 1
            ? t("pickAdvancersSingular", { count: knockoutDrawsMissingAdvancer.length })
            : t("pickAdvancersPlural", { count: knockoutDrawsMissingAdvancer.length })
        ) : (
          t("submitAllPredictions")
        )}
      </Button>
    </div>
  );
}
