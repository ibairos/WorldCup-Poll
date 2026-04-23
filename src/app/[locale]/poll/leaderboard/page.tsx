import { Trophy, ArrowRight, Users } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Link } from "@/i18n/navigation";
import { getCompetitionAction } from "@/app/[locale]/poll/actions";
import { getLeaderboardAction } from "@/app/[locale]/poll/leaderboard/actions";
import { isCompetitionLocked } from "@/lib/action-utils";

export const dynamic = "force-dynamic";

export default async function LeaderboardPage() {
  const t = await getTranslations("leaderboard");
  const tc = await getTranslations("common");

  const competition = await getCompetitionAction();

  const leaderboard = competition
    ? await getLeaderboardAction(competition.id)
    : { data: [] };

  const isLocked = isCompetitionLocked(competition);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{t("title")}</h1>
        <p className="text-muted-foreground">
          {t("subtitle", { competition: competition?.name ?? "" })}
        </p>
      </div>

      <Card className="border-dashed">
        <CardContent className="flex items-center gap-3 py-4">
          <Users className="size-5 shrink-0 text-muted-foreground" />
          <p className="flex-1 text-sm text-muted-foreground">
            {t("leagueStandingsHint")}
          </p>
          <Link
            href="/poll/leagues"
            className={cn(buttonVariants({ variant: "outline", size: "sm" }), "shrink-0")}
          >
            {t("viewMyLeagues")}
          </Link>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Trophy className="size-4" />
            {t("globalRankings")}
          </CardTitle>
          <CardDescription>
            {t("uniquePlayers", { count: leaderboard.data.length })}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {leaderboard.data.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              {t("noPredictions")}
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-12">{t("rank")}</TableHead>
                  <TableHead>{t("player")}</TableHead>
                  <TableHead>{t("league")}</TableHead>
                  <TableHead className="w-24 text-right">{t("points")}</TableHead>
                  {isLocked && <TableHead className="w-16" />}
                </TableRow>
              </TableHeader>
              <TableBody>
                {leaderboard.data.map((entry) => (
                  <TableRow key={entry.cupPredictionId}>
                    <TableCell>
                      <span className={
                        entry.rank <= 3
                          ? "font-bold text-foreground"
                          : "font-medium text-muted-foreground"
                      }>
                        {entry.rank}
                      </span>
                    </TableCell>
                    <TableCell className="font-medium">{entry.displayName}</TableCell>
                    <TableCell>
                      <Badge variant="secondary">{entry.leagueName}</Badge>
                    </TableCell>
                    <TableCell className="text-right font-mono">
                      {tc("pts", { points: entry.totalPoints })}
                    </TableCell>
                    {isLocked && (
                      <TableCell>
                        <Link
                          href={`/poll/leagues/${entry.leagueId}/predictions/${entry.cupPredictionId}`}
                          className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
                        >
                          {tc("view")} <ArrowRight className="size-3" />
                        </Link>
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
