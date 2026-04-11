import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { getCompetitionAction, getMatchesAction, getTeamsAction } from "@/app/poll/actions";
import { GROUPS, STAGE_LABELS, KNOCKOUT_STAGES } from "@/lib/constants";
import { computeGroupStandingsFromScores } from "@/lib/prediction-utils";
import type { MatchScore } from "@/lib/prediction-utils";

export const dynamic = "force-dynamic";

export default async function MatchesPage() {
  const competition = await getCompetitionAction();

  const [matches, teams] = await Promise.all([
    getMatchesAction(competition?.id),
    getTeamsAction(),
  ]);

  const teamMap = new Map(teams.map((t) => [t.id, t]));

  const groupMatches = matches.filter((m) => m.stage === "GROUP");
  const knockoutMatches = matches.filter((m) => m.stage !== "GROUP");

  function teamLabel(teamId: string | null, placeholder?: string | null): string {
    if (teamId) {
      const team = teamMap.get(teamId);
      return team ? `${team.code}` : "TBD";
    }
    return placeholder ?? "TBD";
  }

  function formatMatchDate(datetime: Date): string {
    return new Date(datetime).toLocaleDateString("en-GB", {
      timeZone: "Europe/Madrid",
      day: "numeric",
      month: "short",
    });
  }

  function formatMatchTime(datetime: Date): string {
    return new Date(datetime).toLocaleTimeString("en-GB", {
      timeZone: "Europe/Madrid",
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Matches</h1>
        <p className="text-muted-foreground">
          Full tournament schedule and results for {competition?.name ?? "the competition"}.
        </p>
      </div>

      <Tabs defaultValue="groups">
        <TabsList>
          <TabsTrigger value="groups">Group Stage</TabsTrigger>
          <TabsTrigger value="knockout">Knockout</TabsTrigger>
        </TabsList>

        <TabsContent value="groups" className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {GROUPS.map((group) => {
              const gMatches = groupMatches.filter((m) => m.group === group);
              return (
                <Card key={group}>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm">Group {group}</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    {gMatches.map((match) => (
                      <div key={match.id} className="space-y-0.5">
                        <div className="flex items-center justify-between text-sm">
                          <span className="w-12 text-right font-medium">
                            {teamLabel(match.homeTeamId)}
                          </span>
                          <span className="mx-2 min-w-[3rem] text-center">
                            {match.homeScore !== null && match.awayScore !== null ? (
                              <Badge variant="default">
                                {match.homeScore} – {match.awayScore}
                              </Badge>
                            ) : (
                              <span className="text-muted-foreground">vs</span>
                            )}
                          </span>
                          <span className="w-12 font-medium">
                            {teamLabel(match.awayTeamId)}
                          </span>
                        </div>
                        <p className="text-center text-xs text-muted-foreground">
                          {formatMatchDate(match.datetime)} · {formatMatchTime(match.datetime)}
                        </p>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              );
            })}
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Group Standings</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {(() => {
                  const scores: MatchScore[] = groupMatches
                    .filter((m) => m.homeScore !== null && m.awayScore !== null && m.homeTeamId && m.awayTeamId)
                    .map((m) => ({
                      matchId: m.id,
                      homeTeamId: m.homeTeamId!,
                      awayTeamId: m.awayTeamId!,
                      homeScore: m.homeScore!,
                      awayScore: m.awayScore!,
                      group: m.group!,
                    }));
                  const allStandings = computeGroupStandingsFromScores(scores);

                  return GROUPS.map((group) => {
                    const standings = allStandings.get(group) ?? [];
                    const groupTeamIds = teams.filter((t) => t.group === group).map((t) => t.id);
                    const standingIds = new Set(standings.map((s) => s.teamId));
                    const unranked = groupTeamIds
                      .filter((id) => !standingIds.has(id))
                      .map((id) => ({ teamId: id, points: 0, goalDifference: 0, goalsScored: 0 }));
                    const sorted = [...standings, ...unranked];

                    return (
                      <div key={group}>
                        <p className="mb-1 text-xs font-semibold text-muted-foreground">
                          Group {group}
                        </p>
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead className="w-8">#</TableHead>
                              <TableHead>Team</TableHead>
                              <TableHead className="w-8 text-center">P</TableHead>
                              <TableHead className="w-8 text-center">GD</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {sorted.map((t, i) => (
                              <TableRow key={t.teamId}>
                                <TableCell className="text-xs">{i + 1}</TableCell>
                                <TableCell className="text-xs font-medium">
                                  {teamLabel(t.teamId)}
                                </TableCell>
                                <TableCell className="text-center text-xs">{t.points}</TableCell>
                                <TableCell className="text-center text-xs">{t.goalDifference}</TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </div>
                    );
                  });
                })()}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="knockout" className="space-y-4">
          {KNOCKOUT_STAGES.map((stage) => {
            const stageMatches = knockoutMatches.filter((m) => m.stage === stage);
            if (stageMatches.length === 0) return null;

            return (
              <Card key={stage}>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm">{STAGE_LABELS[stage] ?? stage}</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  {stageMatches.map((match) => (
                    <div key={match.id} className="space-y-0.5">
                      <div className="flex items-center justify-between text-sm">
                        <span className="w-28 truncate text-right font-medium">
                          {teamLabel(match.homeTeamId, match.placeholderHome)}
                        </span>
                        <span className="mx-2 min-w-[3rem] text-center">
                          {match.homeScore !== null && match.awayScore !== null ? (
                            <Badge variant="default">
                              {match.homeScore} – {match.awayScore}
                              {match.homePenaltyScore !== null && match.awayPenaltyScore !== null && (
                                <span className="ml-1 text-xs">
                                  ({match.homePenaltyScore}-{match.awayPenaltyScore} pen)
                                </span>
                              )}
                            </Badge>
                          ) : (
                            <span className="text-muted-foreground">vs</span>
                          )}
                        </span>
                        <span className="w-28 truncate font-medium">
                          {teamLabel(match.awayTeamId, match.placeholderAway)}
                        </span>
                      </div>
                      <p className="text-center text-xs text-muted-foreground">
                        {formatMatchDate(match.datetime)} · {formatMatchTime(match.datetime)}
                      </p>
                    </div>
                  ))}
                </CardContent>
              </Card>
            );
          })}
        </TabsContent>
      </Tabs>
    </div>
  );
}
