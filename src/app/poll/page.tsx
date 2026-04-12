import Link from "next/link";
import { Calendar, Users, Trophy, ArrowRight, Info, Check } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { getCompetitionAction, getMyLeaguesAction, getTodayMatchesAction } from "@/app/poll/actions";
import { getLeaderboardAction } from "@/app/poll/leaderboard/actions";
import { isCompetitionLocked } from "@/lib/action-utils";

export const dynamic = "force-dynamic";

export default async function PollDashboardPage() {
  const [competition, myLeagues, todayMatches] = await Promise.all([
    getCompetitionAction(),
    getMyLeaguesAction(),
    getTodayMatchesAction(),
  ]);

  const leaderboard = competition
    ? await getLeaderboardAction(competition.id)
    : { data: [] };

  const isLocked = isCompetitionLocked(competition);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
        <p className="text-muted-foreground">
          Welcome to the 2026 FIFA World Cup prediction poll.
        </p>
      </div>

      {!competition ? (
        <Card>
          <CardContent className="flex items-center gap-3 py-6">
            <Info className="size-5 shrink-0 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">
              No competition has been set up yet. Contact an admin to get started.
            </p>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base">{competition.name}</CardTitle>
              <Badge variant={isLocked ? "destructive" : "secondary"}>
                {isLocked ? "Predictions Locked" : "Predictions Open"}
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
              Today&apos;s Matches
            </CardDescription>
            <CardTitle className="text-2xl">{todayMatches.length}</CardTitle>
          </CardHeader>
          <CardContent>
            {todayMatches.length === 0 ? (
              <p className="text-sm text-muted-foreground">No matches scheduled for today.</p>
            ) : (
              <div className="space-y-2">
                {todayMatches.slice(0, 4).map((match) => (
                  <div key={match.id} className="flex items-center justify-between text-sm">
                    <span className="font-medium">
                      {match.homeTeam?.code ?? match.placeholderHome ?? "TBD"}
                    </span>
                    <span className="text-muted-foreground">
                      {match.homeScore !== null && match.awayScore !== null
                        ? `${match.homeScore} - ${match.awayScore}`
                        : "vs"}
                    </span>
                    <span className="font-medium">
                      {match.awayTeam?.code ?? match.placeholderAway ?? "TBD"}
                    </span>
                  </div>
                ))}
                {todayMatches.length > 4 && (
                  <p className="text-xs text-muted-foreground">
                    +{todayMatches.length - 4} more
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
              My Leagues
            </CardDescription>
            <CardTitle className="text-2xl">{myLeagues.length}</CardTitle>
          </CardHeader>
          <CardContent>
            {myLeagues.length === 0 ? (
              <div className="space-y-2">
                <p className="text-sm text-muted-foreground">You haven&apos;t joined any leagues yet.</p>
                <Link
                  href="/poll/leagues"
                  className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
                >
                  Browse Leagues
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
                    <Badge variant="secondary">{league.memberCount} members</Badge>
                  </Link>
                ))}
                {myLeagues.length > 3 && (
                  <Link
                    href="/poll/leagues"
                    className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
                  >
                    View all <ArrowRight className="size-3" />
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
              Global Leaderboard
            </CardDescription>
            <CardTitle className="text-2xl">Top 5</CardTitle>
          </CardHeader>
          <CardContent>
            {leaderboard.data.length === 0 ? (
              <p className="text-sm text-muted-foreground">No predictions submitted yet.</p>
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
                    <span className="font-mono text-xs">{entry.totalPoints} pts</span>
                  </div>
                ))}
              </div>
            )}
            {leaderboard.data.length > 0 && (
              <Link
                href="/poll/leaderboard"
                className="mt-3 flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
              >
                Full leaderboard <ArrowRight className="size-3" />
              </Link>
            )}
          </CardContent>
        </Card>
      </div>

      {!isLocked && myLeagues.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Your Predictions</CardTitle>
            <CardDescription>
              Choose a league to make or edit your predictions.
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
                Leagues with ✓ already have submitted predictions. Click to edit them.
              </p>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
