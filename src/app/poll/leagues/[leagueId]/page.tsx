import Link from "next/link";
import { notFound } from "next/navigation";
import { Trophy, ArrowRight, Check } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { getLeagueDetailAction, getCompetitionAction } from "@/app/poll/actions";
import { isCompetitionLocked } from "@/lib/action-utils";
import { LeaveLeagueButton } from "@/components/leave-league-button";

export const dynamic = "force-dynamic";

interface LeagueDetailPageProps {
  params: Promise<{ leagueId: string }>;
}

export default async function LeagueDetailPage({ params }: LeagueDetailPageProps) {
  const { leagueId } = await params;

  const [leagueResult, competition] = await Promise.all([
    getLeagueDetailAction(leagueId),
    getCompetitionAction(),
  ]);

  if (leagueResult.error === "You are not a member of this league.") {
    return (
      <div className="flex flex-col items-center justify-center gap-4 py-16">
        <h1 className="text-2xl font-bold">Not a Member</h1>
        <p className="text-muted-foreground">You are not a member of this league.</p>
        <Link href="/poll/leagues" className={cn(buttonVariants())}>
          Browse Leagues
        </Link>
      </div>
    );
  }

  if (leagueResult.error || !leagueResult.data) {
    notFound();
  }

  const league = leagueResult.data;
  const userId = leagueResult.userId;

  const isLocked = isCompetitionLocked(competition);

  const membersWithPoints = league.memberships
    .map((m) => {
      const cp = m.cupPredictions.find((p) => p.competitionId === competition?.id);
      return {
        ...m,
        totalPoints: cp?.totalPoints ?? 0,
        cupPredictionId: cp?.id ?? null,
        rank: 0,
      };
    })
    .sort((a, b) => b.totalPoints - a.totalPoints);

  let currentRank = 1;
  for (let i = 0; i < membersWithPoints.length; i++) {
    if (i > 0 && membersWithPoints[i].totalPoints < membersWithPoints[i - 1].totalPoints) {
      currentRank = i + 1;
    }
    membersWithPoints[i].rank = currentRank;
  }

  const currentMembership = league.memberships.find((m) => m.userId === userId);
  const isLeagueAdmin = currentMembership?.role === "ADMIN";

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{league.name}</h1>
          <p className="text-muted-foreground">
            {league.memberships.length} members
          </p>
        </div>
        <div className="flex items-center gap-2">
          {!isLocked && competition && (
            <Link
              href={`/poll/leagues/${leagueId}/predict`}
              className={cn(buttonVariants({ size: "sm" }))}
            >
              <Trophy className="mr-1 size-4" />
              Make Predictions
            </Link>
          )}
          {!isLeagueAdmin && (
            <LeaveLeagueButton leagueId={leagueId} leagueName={league.name} />
          )}
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Leaderboard</CardTitle>
          <CardDescription>
            Rankings for {competition?.name ?? "the competition"}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-12">#</TableHead>
                <TableHead>Player</TableHead>
                <TableHead className="w-20">Role</TableHead>
                <TableHead className="w-24 text-right">Points</TableHead>
                <TableHead className="w-24" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {membersWithPoints.map((member) => (
                <TableRow
                  key={member.id}
                  className={member.userId === userId ? "bg-muted/50" : undefined}
                >
                  <TableCell className="font-bold text-muted-foreground">
                    {member.rank}
                  </TableCell>
                  <TableCell className="font-medium">
                    {member.displayName}
                    {member.userId === userId && (
                      <Badge variant="secondary" className="ml-2">You</Badge>
                    )}
                  </TableCell>
                  <TableCell>
                    <Badge variant={member.role === "ADMIN" ? "default" : "secondary"}>
                      {member.role}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right font-mono">
                    {member.totalPoints} pts
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      {member.cupPredictionId && !isLocked && member.userId !== userId && (
                        <span className="flex items-center gap-1 text-xs text-green-600 dark:text-green-400">
                          <Check className="size-3" />
                          Submitted
                        </span>
                      )}
                      {(isLocked || member.userId === userId) && member.cupPredictionId && (
                        <Link
                          href={`/poll/leagues/${leagueId}/predictions/${member.cupPredictionId}`}
                          className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
                        >
                          View <ArrowRight className="size-3" />
                        </Link>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
