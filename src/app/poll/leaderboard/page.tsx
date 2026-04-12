import Link from "next/link";
import { Trophy, ArrowRight } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { getCompetitionAction } from "@/app/poll/actions";
import { getLeaderboardAction } from "@/app/poll/leaderboard/actions";
import { isCompetitionLocked } from "@/lib/action-utils";

export const dynamic = "force-dynamic";

export default async function LeaderboardPage() {
  const competition = await getCompetitionAction();

  const leaderboard = competition
    ? await getLeaderboardAction(competition.id)
    : { data: [] };

  const isLocked = isCompetitionLocked(competition);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Leaderboard</h1>
        <p className="text-muted-foreground">
          Global rankings for {competition?.name ?? "the competition"}.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Trophy className="size-4" />
            Global Rankings
          </CardTitle>
          <CardDescription>
            {leaderboard.data.length} unique players &middot; Showing each player&apos;s best prediction across all leagues
          </CardDescription>
        </CardHeader>
        <CardContent>
          {leaderboard.data.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              No predictions have been submitted yet.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-12">#</TableHead>
                  <TableHead>Player</TableHead>
                  <TableHead>League</TableHead>
                  <TableHead className="w-24 text-right">Points</TableHead>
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
                      {entry.totalPoints} pts
                    </TableCell>
                    {isLocked && (
                      <TableCell>
                        <Link
                          href={`/poll/leagues/${entry.leagueId}/predictions/${entry.cupPredictionId}`}
                          className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
                        >
                          View <ArrowRight className="size-3" />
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
