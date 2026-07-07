import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Link } from "@/i18n/navigation";
import { viewCupPredictionAction } from "@/app/[locale]/poll/predictions/actions";
import { KNOCKOUT_STAGES } from "@/lib/constants";
import { teamDisplayName, translatePlaceholder } from "@/lib/team-display";
import { PredictionKnockoutBracket } from "./prediction-knockout-bracket";

export const dynamic = "force-dynamic";

interface ViewPredictionPageProps {
  params: Promise<{ leagueId: string; cupPredictionId: string }>;
}

export default async function ViewPredictionPage({ params }: ViewPredictionPageProps) {
  const { leagueId, cupPredictionId } = await params;
  const t = await getTranslations("predictions");
  const ts = await getTranslations("stages");
  const tt = await getTranslations("tournaments");
  const tc = await getTranslations("common");
  const tTeams = await getTranslations("teams");
  const tMatches = await getTranslations("matches");
  const tPh = await getTranslations("placeholders");

  const result = await viewCupPredictionAction(cupPredictionId, leagueId);

  if (result.error === "PREDICTIONS_NOT_LOCKED_YET") {
    const te = await getTranslations("errors");
    return (
      <div className="flex flex-col items-center justify-center gap-4 py-16">
        <h1 className="text-xl font-bold">{te("PREDICTIONS_NOT_LOCKED_YET")}</h1>
        <Link href={`/poll/leagues/${leagueId}`} className={cn(buttonVariants())}>
          {tc("previous")}
        </Link>
      </div>
    );
  }

  if (result.error === "MUST_BE_MEMBER") {
    const te = await getTranslations("errors");
    return (
      <div className="flex flex-col items-center justify-center gap-4 py-16">
        <h1 className="text-xl font-bold">{te("MUST_BE_MEMBER")}</h1>
        <Link href="/poll/leagues" className={cn(buttonVariants())}>
          {t("browseLeagues")}
        </Link>
      </div>
    );
  }

  if (result.error || !result.data) { notFound(); }

  const prediction = result.data;
  const groupMatchPredictions = prediction.matchPredictions.filter((mp) => mp.match.stage === "GROUP");
  const knockoutMatchPredictions = prediction.matchPredictions.filter((mp) => mp.match.stage !== "GROUP");
  const groups = [...new Set(groupMatchPredictions.map((mp) => mp.match.group).filter((g): g is string => g !== null))].sort();

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center gap-3">
        <Link href={`/poll/leagues/${leagueId}`} className={cn(buttonVariants({ variant: "ghost", size: "icon-sm" }))}>
          <ArrowLeft className="size-4" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            {t("title", { name: prediction.membership.displayName })}
          </h1>
          <p className="text-muted-foreground">{t("totalPoints", { points: prediction.totalPoints })}</p>
        </div>
      </div>

      {prediction.tournamentPredictions.length > 0 && (
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base">{t("tournamentAwards")}</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {prediction.tournamentPredictions.map((tp) => (
              <div key={tp.type} className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">{tt(tp.type)}</span>
                <div className="flex items-center gap-2">
                  <Badge variant="secondary">
                    {tp.team ? teamDisplayName(tTeams(tp.team.code), tp.team.code) : (tp.player?.name ?? "—")}
                  </Badge>
                  {tp.pointsEarned > 0 && <Badge className="text-xs">{tp.pointsEarned}pts</Badge>}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {prediction.advancementPredictions.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">{t("advancementPredictions")}</CardTitle>
            <CardDescription>{t("advancementDescription")}</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {KNOCKOUT_STAGES.filter((s) => s !== "THIRD_PLACE").map((stage) => {
                const stagePredictions = prediction.advancementPredictions.filter((ap) => ap.stage === stage);
                if (stagePredictions.length === 0) return null;
                const stagePoints = stagePredictions.reduce((sum, ap) => sum + ap.pointsEarned, 0);
                const hitCount = stagePredictions.filter((ap) => ap.pointsEarned > 0).length;
                return (
                  <div key={stage}>
                    <div className="mb-1 flex items-center justify-between">
                      <p className="text-xs font-semibold text-muted-foreground">
                        {ts(stage)} ({t("teams", { count: stagePredictions.length })})
                      </p>
                      <div className="flex items-center gap-1">
                        <span className="text-[10px] text-muted-foreground">
                          {hitCount}/{stagePredictions.length}
                        </span>
                        {stagePoints > 0 && <Badge className="text-xs">{stagePoints}pts</Badge>}
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {stagePredictions.map((ap) => (
                        <Badge
                          key={ap.team.id}
                          variant={ap.pointsEarned > 0 ? "default" : "secondary"}
                          className={cn(
                            "text-xs",
                            ap.pointsEarned > 0
                              ? "bg-emerald-600 text-white hover:bg-emerald-600 dark:bg-emerald-700"
                              : "opacity-70",
                          )}
                        >
                          {teamDisplayName(tTeams(ap.team.code), ap.team.code)}
                        </Badge>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {prediction.groupPositionPredictions.length > 0 && (
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base">{t("groupStandings")}</CardTitle></CardHeader>
          <CardContent>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {prediction.groupPositionPredictions.map((gp) => (
                <div key={gp.group}>
                  <div className="mb-1 flex items-center justify-between">
                    <p className="text-xs font-semibold text-muted-foreground">{tMatches("group", { letter: gp.group })}</p>
                    {gp.pointsEarned > 0 && <Badge className="text-xs">{gp.pointsEarned}pts</Badge>}
                  </div>
                  <div className="space-y-1 text-sm">
                    {[gp.firstPlaceTeam, gp.secondPlaceTeam, gp.thirdPlaceTeam, gp.fourthPlaceTeam].map((team, i) => (
                      <div key={i} className="flex items-center gap-2">
                        <span className="w-4 text-right font-bold text-muted-foreground">{i + 1}</span>
                        <span>{teamDisplayName(tTeams(team.code), team.code)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {groups.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">{t("groupMatchPredictions")}</CardTitle>
            <CardDescription>{t("matchCount", { count: groupMatchPredictions.length })}</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {groups.map((group) => {
                const gMatches = groupMatchPredictions.filter((mp) => mp.match.group === group);
                return (
                  <div key={group}>
                    <p className="mb-1 text-xs font-semibold text-muted-foreground">{tMatches("group", { letter: group })}</p>
                    <div className="space-y-1">
                      {gMatches.map((mp) => (
                        <div key={mp.id} className="grid grid-cols-[1fr_auto_1fr_2.5rem] items-center gap-1.5 text-xs">
                          <span className="truncate text-right font-medium">{mp.match.homeTeam ? teamDisplayName(tTeams(mp.match.homeTeam.code), mp.match.homeTeam.code) : tc("tbd")}</span>
                          <Badge variant="secondary" className="justify-self-center text-xs">{mp.predictedHomeScore} – {mp.predictedAwayScore}</Badge>
                          <span className="truncate font-medium">{mp.match.awayTeam ? teamDisplayName(tTeams(mp.match.awayTeam.code), mp.match.awayTeam.code) : tc("tbd")}</span>
                          {mp.pointsEarned > 0 ? <Badge className="justify-self-end text-xs">{mp.pointsEarned}pts</Badge> : <span />}
                        </div>
                      ))}
                    </div>

                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {knockoutMatchPredictions.length > 0 && (() => {
        const bracketMatches = knockoutMatchPredictions.map((mp) => {
          const predHome = mp.predictedHomeTeam as { id: string; code: string } | null;
          const predAway = mp.predictedAwayTeam as { id: string; code: string } | null;
          return {
            id: mp.match.id,
            matchNumber: mp.match.matchNumber,
            stage: mp.match.stage,
            homeTeamId: predHome?.id ?? mp.match.homeTeam?.id ?? null,
            awayTeamId: predAway?.id ?? mp.match.awayTeam?.id ?? null,
            placeholderHome: mp.match.placeholderHome,
            placeholderAway: mp.match.placeholderAway,
            homeScore: mp.predictedHomeScore,
            awayScore: mp.predictedAwayScore,
          };
        });

        const bracketScores: Record<string, { homeScore: number; awayScore: number }> = {};
        const bracketAdvancers: Record<string, string> = {};
        const bracketTeamLabels: Record<string, string> = {};
        const bracketPoints: Record<string, number> = {};

        for (const mp of knockoutMatchPredictions) {
          bracketScores[mp.match.id] = { homeScore: mp.predictedHomeScore, awayScore: mp.predictedAwayScore };
          const predAdvancer = mp.predictedAdvancingTeam as { id: string; code: string } | null;
          if (predAdvancer && mp.predictedHomeScore === mp.predictedAwayScore) {
            bracketAdvancers[mp.match.id] = predAdvancer.id;
          }
          const predHome = mp.predictedHomeTeam as { id: string; code: string } | null;
          const predAway = mp.predictedAwayTeam as { id: string; code: string } | null;
          if (predHome) bracketTeamLabels[predHome.id] = teamDisplayName(tTeams(predHome.code), predHome.code);
          if (predAway) bracketTeamLabels[predAway.id] = teamDisplayName(tTeams(predAway.code), predAway.code);
          if (mp.match.homeTeam) bracketTeamLabels[mp.match.homeTeam.id] = teamDisplayName(tTeams(mp.match.homeTeam.code), mp.match.homeTeam.code);
          if (mp.match.awayTeam) bracketTeamLabels[mp.match.awayTeam.id] = teamDisplayName(tTeams(mp.match.awayTeam.code), mp.match.awayTeam.code);
          if (mp.pointsEarned > 0) bracketPoints[mp.match.id] = mp.pointsEarned;
        }

        return (
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">{t("knockoutMatchPredictions")}</CardTitle>
              <CardDescription>{t("matchCount", { count: knockoutMatchPredictions.length })}</CardDescription>
            </CardHeader>
            <CardContent>
              <PredictionKnockoutBracket
                knockoutMatches={bracketMatches}
                teamLabels={bracketTeamLabels}
                matchScores={bracketScores}
                knockoutAdvancers={bracketAdvancers}
                pointsByMatchId={bracketPoints}
              />
            </CardContent>
          </Card>
        );
      })()}
    </div>
  );
}
