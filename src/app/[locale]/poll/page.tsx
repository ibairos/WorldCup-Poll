import { Calendar, Users, Trophy, ArrowRight, Info, Check } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Link } from "@/i18n/navigation";
import { getCompetitionAction, getMyLeaguesAction, getTodayMatchesAction } from "@/app/[locale]/poll/actions";
import { getLeaderboardAction } from "@/app/[locale]/poll/leaderboard/actions";
import { isCompetitionLocked } from "@/lib/action-utils";
import { teamDisplayName, translatePlaceholder } from "@/lib/team-display";

export const dynamic = "force-dynamic";

export default async function PollDashboardPage() {
  const t = await getTranslations("dashboard");
  const tc = await getTranslations("common");
  const tTeams = await getTranslations("teams");
  const tPh = await getTranslations("placeholders");

  const competition = await getCompetitionAction();

  const [myLeagues, todayMatches, leaderboard] = await Promise.all([
    getMyLeaguesAction(competition?.id),
    getTodayMatchesAction(competition?.id),
    competition ? getLeaderboardAction(competition.id) : Promise.resolve({ data: [] }),
  ]);

  const isLocked = isCompetitionLocked(competition);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{t("title")}</h1>
        <p className="text-muted-foreground">
          {t("welcome")}
        </p>
      </div>

      {!competition ? (
        <Card>
          <CardContent className="flex items-center gap-3 py-6">
            <Info className="size-5 shrink-0 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">
              {t("noCompetition")}
            </p>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base">{competition.name}</CardTitle>
              <Badge variant={isLocked ? "destructive" : "secondary"}>
                {isLocked ? t("predictionsLocked") : t("predictionsOpen")}
              </Badge>
            </div>
          </CardHeader>
        </Card>
      )}

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-2">
              <Calendar className="size-4" />
              {t("todayMatches")}
            </CardDescription>
            <CardTitle className="text-2xl">{todayMatches.length}</CardTitle>
          </CardHeader>
          <CardContent>
            {todayMatches.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t("noMatchesToday")}</p>
            ) : (
              <div className="space-y-2">
                {todayMatches.slice(0, 4).map((match) => (
                  <div key={match.id} className="flex flex-col gap-0.5">
                    <span className="text-center text-xs text-muted-foreground">
                      {new Date(match.datetime).toLocaleTimeString("en-GB", {
                        timeZone: "Europe/Madrid",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-medium">
                        {match.homeTeam ? teamDisplayName(tTeams(match.homeTeam.code), match.homeTeam.code) : (match.placeholderHome ? translatePlaceholder(match.placeholderHome, tPh) : tc("tbd"))}
                      </span>
                      <span className="text-muted-foreground">
                        {match.homeScore !== null && match.awayScore !== null
                          ? `${match.homeScore} - ${match.awayScore}`
                          : tc("vs")}
                      </span>
                      <span className="font-medium">
                        {match.awayTeam ? teamDisplayName(tTeams(match.awayTeam.code), match.awayTeam.code) : (match.placeholderAway ? translatePlaceholder(match.placeholderAway, tPh) : tc("tbd"))}
                      </span>
                    </div>
                  </div>
                ))}
                {todayMatches.length > 4 && (
                  <p className="text-xs text-muted-foreground">
                    {tc("more", { count: todayMatches.length - 4 })}
                  </p>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-2">
              <Users className="size-4" />
              {t("myLeagues")}
            </CardDescription>
            <CardTitle className="text-2xl">{myLeagues.length}</CardTitle>
          </CardHeader>
          <CardContent>
            {myLeagues.length === 0 ? (
              <div className="space-y-2">
                <p className="text-sm text-muted-foreground">{t("noLeaguesYet")}</p>
                <Link
                  href="/poll/leagues"
                  className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
                >
                  {t("browseLeagues")}
                </Link>
              </div>
            ) : (
              <div className="space-y-2">
                {myLeagues.slice(0, 3).map((league) => (
                  <Link
                    key={league.leagueId}
                    href={`/poll/leagues/${league.leagueId}`}
                    className="flex items-center justify-between rounded-md p-1.5 text-sm transition-colors hover:bg-muted"
                  >
                    <span className="font-medium">{league.leagueName}</span>
                    <Badge variant="secondary">{tc("members", { count: league.memberCount })}</Badge>
                  </Link>
                ))}
                {myLeagues.length > 3 && (
                  <Link
                    href="/poll/leagues"
                    className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
                  >
                    {tc("viewAll")} <ArrowRight className="size-3" />
                  </Link>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-2">
              <Trophy className="size-4" />
              {t("globalLeaderboard")}
            </CardDescription>
            <CardTitle className="text-2xl">{t("top5")}</CardTitle>
          </CardHeader>
          <CardContent>
            {leaderboard.data.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t("noPredictionsYet")}</p>
            ) : (
              <div className="space-y-2">
                {leaderboard.data.slice(0, 5).map((entry) => (
                  <div
                    key={entry.cupPredictionId}
                    className="flex items-center justify-between text-sm"
                  >
                    <div className="flex items-center gap-2">
                      <span className="w-5 text-right font-bold text-muted-foreground">
                        {entry.rank}
                      </span>
                      <span className="font-medium">{entry.displayName}</span>
                    </div>
                    <span className="font-mono text-xs">{tc("pts", { points: entry.totalPoints })}</span>
                  </div>
                ))}
              </div>
            )}
            {leaderboard.data.length > 0 && (
              <Link
                href="/poll/leaderboard"
                className="mt-3 flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
              >
                {t("fullLeaderboard")} <ArrowRight className="size-3" />
              </Link>
            )}
          </CardContent>
        </Card>
      </div>

      {!isLocked && myLeagues.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t("yourPredictions")}</CardTitle>
            <CardDescription>
              {t("choosePredictionLeague")}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {myLeagues.map((league) => (
                <Link
                  key={league.leagueId}
                  href={`/poll/leagues/${league.leagueId}/predict`}
                  className={cn(
                    buttonVariants({ variant: league.cupPredictionId ? "secondary" : "outline", size: "sm" }),
                    "gap-1.5"
                  )}
                >
                  {league.cupPredictionId && <Check className="size-3" />}
                  {league.leagueName}
                  {!league.cupPredictionId && <ArrowRight className="ml-1 size-3" />}
                </Link>
              ))}
            </div>
            {myLeagues.some((l) => l.cupPredictionId) && (
              <p className="mt-2 text-xs text-muted-foreground">
                {t("editHint")}
              </p>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
