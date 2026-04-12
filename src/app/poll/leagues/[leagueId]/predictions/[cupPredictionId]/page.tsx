import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { viewCupPredictionAction } from "@/app/poll/predictions/actions";
import { STAGE_LABELS, KNOCKOUT_STAGES, TOURNAMENT_PREDICTION_LABELS } from "@/lib/constants";

export const dynamic = "force-dynamic";

interface ViewPredictionPageProps {
  params: Promise<{ leagueId: string; cupPredictionId: string }>;
}

export default async function ViewPredictionPage({ params }: ViewPredictionPageProps) {
  const { leagueId, cupPredictionId } = await params;

  const result = await viewCupPredictionAction(cupPredictionId, leagueId);

  if (result.error || !result.data) {
    notFound();
  }

  const prediction = result.data;

  const groupMatchPredictions = prediction.matchPredictions.filter(
    (mp) => mp.match.stage === "GROUP"
  );
  const knockoutMatchPredictions = prediction.matchPredictions.filter(
    (mp) => mp.match.stage !== "GROUP"
  );

  const groups = [...new Set(groupMatchPredictions.map((mp) => mp.match.group).filter(Boolean))].sort();

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center gap-3">
        <Link
          href={`/poll/leagues/${leagueId}`}
          className={cn(buttonVariants({ variant: "ghost", size: "icon-sm" }))}
        >
          <ArrowLeft className="size-4" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            {prediction.membership.displayName}&apos;s Predictions
          </h1>
          <p className="text-muted-foreground">
            {prediction.totalPoints} total points
          </p>
        </div>
      </div>

      {prediction.tournamentPredictions.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Tournament Awards</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {prediction.tournamentPredictions.map((tp) => (
              <div key={tp.type} className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">
                  {TOURNAMENT_PREDICTION_LABELS[tp.type] ?? tp.type}
                </span>
                <div className="flex items-center gap-2">
                  <Badge variant="secondary">
                    {tp.type === "CHAMPION"
                      ? (tp.team?.code ?? "—")
                      : (tp.player?.name ?? "—")}
                  </Badge>
                  {tp.pointsEarned > 0 && (
                    <Badge className="text-xs">{tp.pointsEarned}pts</Badge>
                  )}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {prediction.advancementPredictions.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Advancement Predictions</CardTitle>
            <CardDescription>Teams predicted to reach each knockout stage</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {KNOCKOUT_STAGES.filter((s) => s !== "THIRD_PLACE").map((stage) => {
                const stagePredictions = prediction.advancementPredictions
                  .filter((ap) => ap.stage === stage);
                if (stagePredictions.length === 0) return null;

                const stagePoints = stagePredictions.reduce((sum, ap) => sum + ap.pointsEarned, 0);

                return (
                  <div key={stage}>
                    <div className="mb-1 flex items-center justify-between">
                      <p className="text-xs font-semibold text-muted-foreground">
                        {STAGE_LABELS[stage]} ({stagePredictions.length} teams)
                      </p>
                      {stagePoints > 0 && (
                        <Badge className="text-xs">{stagePoints}pts</Badge>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {stagePredictions.map((ap) => (
                        <Badge key={ap.team.id} variant="secondary" className="text-xs">
                          {ap.team.code}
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
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Group Standings Predictions</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {prediction.groupPositionPredictions.map((gp) => (
                <div key={gp.group}>
                  <div className="mb-1 flex items-center justify-between">
                    <p className="text-xs font-semibold text-muted-foreground">
                      Group {gp.group}
                    </p>
                    {gp.pointsEarned > 0 && (
                      <Badge className="text-xs">{gp.pointsEarned}pts</Badge>
                    )}
                  </div>
                  <div className="space-y-1 text-sm">
                    <div className="flex items-center gap-2">
                      <span className="w-4 text-right font-bold text-muted-foreground">1</span>
                      <span>{gp.firstPlaceTeam.code}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="w-4 text-right font-bold text-muted-foreground">2</span>
                      <span>{gp.secondPlaceTeam.code}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="w-4 text-right font-bold text-muted-foreground">3</span>
                      <span>{gp.thirdPlaceTeam.code}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="w-4 text-right font-bold text-muted-foreground">4</span>
                      <span>{gp.fourthPlaceTeam.code}</span>
                    </div>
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
            <CardTitle className="text-base">Group Match Predictions</CardTitle>
            <CardDescription>{groupMatchPredictions.length} matches</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {groups.map((group) => {
                const gMatches = groupMatchPredictions.filter((mp) => mp.match.group === group);
                return (
                  <div key={group}>
                    <p className="mb-1 text-xs font-semibold text-muted-foreground">
                      Group {group}
                    </p>
                    <div className="space-y-1">
                      {gMatches.map((mp) => (
                        <div key={mp.id} className="flex items-center justify-between text-xs">
                          <span className="w-10 text-right font-medium">
                            {mp.match.homeTeam?.code ?? "TBD"}
                          </span>
                          <Badge variant="secondary" className="text-xs">
                            {mp.predictedHomeScore} – {mp.predictedAwayScore}
                          </Badge>
                          <span className="w-10 font-medium">
                            {mp.match.awayTeam?.code ?? "TBD"}
                          </span>
                          {mp.pointsEarned > 0 && (
                            <Badge className="ml-1 text-xs">{mp.pointsEarned}pts</Badge>
                          )}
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

      {knockoutMatchPredictions.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Knockout Match Predictions</CardTitle>
            <CardDescription>{knockoutMatchPredictions.length} matches</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-12">#</TableHead>
                  <TableHead>Stage</TableHead>
                  <TableHead className="text-center">Prediction</TableHead>
                  <TableHead className="w-16 text-right">Pts</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {knockoutMatchPredictions.map((mp) => {
                  const predHome = mp.predictedHomeTeam as { id: string; code: string } | null;
                  const predAway = mp.predictedAwayTeam as { id: string; code: string } | null;
                  const predAdvancer = mp.predictedAdvancingTeam as { id: string; code: string } | null;
                  const homeLabel = predHome?.code
                    ?? mp.match.homeTeam?.code
                    ?? mp.match.placeholderHome
                    ?? "TBD";
                  const awayLabel = predAway?.code
                    ?? mp.match.awayTeam?.code
                    ?? mp.match.placeholderAway
                    ?? "TBD";

                  return (
                    <TableRow key={mp.id}>
                      <TableCell className="text-xs text-muted-foreground">
                        {mp.match.matchNumber}
                      </TableCell>
                      <TableCell className="text-xs">
                        {STAGE_LABELS[mp.match.stage] ?? mp.match.stage}
                      </TableCell>
                      <TableCell className="text-center text-xs">
                        <span className="font-medium">{homeLabel}</span>
                        {" "}
                        <Badge variant="secondary" className="text-xs">
                          {mp.predictedHomeScore} – {mp.predictedAwayScore}
                        </Badge>
                        {" "}
                        <span className="font-medium">{awayLabel}</span>
                        {predAdvancer && mp.predictedHomeScore === mp.predictedAwayScore && (
                          <span className="ml-1 text-xs text-muted-foreground">
                            ({predAdvancer.code} on pens)
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="text-right font-mono text-xs">
                        {mp.pointsEarned > 0 ? `${mp.pointsEarned}` : "—"}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
