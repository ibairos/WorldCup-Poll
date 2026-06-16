import { notFound } from "next/navigation";
import { Trophy, ArrowRight, Check } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { Link } from "@/i18n/navigation";
import { getLeagueDetailAction, getCompetitionAction } from "@/app/[locale]/poll/actions";
import { isCompetitionLocked, isKnockoutReentryOpen } from "@/lib/action-utils";
import { getUserRoleAction } from "@/lib/auth-utils";
import { LeaveLeagueButton } from "@/components/leave-league-button";
import { LeagueAdminCard } from "@/components/admin/league-admin-card";

export const dynamic = "force-dynamic";

interface LeagueDetailPageProps {
  params: Promise<{ leagueId: string }>;
}

export default async function LeagueDetailPage({ params }: LeagueDetailPageProps) {
  const { leagueId } = await params;
  const t = await getTranslations("leagues");
  const tc = await getTranslations("common");

  const [leagueResult, competition] = await Promise.all([
    getLeagueDetailAction(leagueId),
    getCompetitionAction(),
  ]);

  if (leagueResult.error === "NOT_A_MEMBER") {
    return (
      <div className="flex flex-col items-center justify-center gap-4 py-16">
        <h1 className="text-2xl font-bold">{t("notAMember")}</h1>
        <p className="text-muted-foreground">{t("notAMemberDescription")}</p>
        <Link href="/poll/leagues" className={cn(buttonVariants())}>
          {t("viewLeague")}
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
  const reentryOpen = isKnockoutReentryOpen(competition);
  const canPredict = (!isLocked || reentryOpen) && !!competition;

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
  const { isAdmin: isSiteAdmin } = await getUserRoleAction();
  const canManageLeague = isLeagueAdmin || isSiteAdmin;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{league.name}</h1>
          <p className="text-muted-foreground">
            {tc("members", { count: league.memberships.length })}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {canPredict && (
            <Link
              href={`/poll/leagues/${leagueId}/predict`}
              className={cn(buttonVariants({ size: "sm" }))}
            >
              <Trophy className="mr-1 size-4" />
              {reentryOpen ? t("editKnockoutPredictions") : t("makePredictions")}
            </Link>
          )}
          <LeaveLeagueButton
            leagueId={leagueId}
            leagueName={league.name}
            isLocked={isLocked}
            isLeagueAdmin={isLeagueAdmin}
          />
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("leagueStandings")}</CardTitle>
          <CardDescription>
            {t("rankingsFor", { competition: competition?.name ?? "" })}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-12">#</TableHead>
                <TableHead>{t("player")}</TableHead>
                <TableHead className="w-20">{t("role")}</TableHead>
                <TableHead className="w-24 text-right">{t("points")}</TableHead>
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
                      <Badge variant="secondary" className="ml-2">{tc("you")}</Badge>
                    )}
                  </TableCell>
                  <TableCell>
                    <Badge variant={member.role === "ADMIN" ? "default" : "secondary"}>
                      {member.role}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right font-mono">
                    {tc("pts", { points: member.totalPoints })}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      {member.cupPredictionId && !isLocked && member.userId !== userId && (
                        <span className="flex items-center gap-1 text-xs text-green-600 dark:text-green-400">
                          <Check className="size-3" />
                          {tc("submitted")}
                        </span>
                      )}
                      {(isLocked || member.userId === userId) && member.cupPredictionId && (
                        <Link
                          href={`/poll/leagues/${leagueId}/predictions/${member.cupPredictionId}`}
                          className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
                        >
                          {tc("view")} <ArrowRight className="size-3" />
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

      {canManageLeague && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t("leagueManagement")}</CardTitle>
          </CardHeader>
          <CardContent>
            <LeagueAdminCard league={{ id: league.id, name: league.name, memberCount: league.memberships.length }} />
          </CardContent>
        </Card>
      )}
    </div>
  );
}
