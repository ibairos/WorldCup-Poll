import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { getCompetitionAction, getMatchesAction, getTeamsAction } from "@/app/poll/actions";

export const dynamic = "force-dynamic";

const STAGE_LABELS: Record<string, string> = {
  GROUP: "Group Stage",
  ROUND_OF_32: "Round of 32",
  ROUND_OF_16: "Round of 16",
  QUARTER_FINAL: "Quarter-Finals",
  SEMI_FINAL: "Semi-Finals",
  THIRD_PLACE: "3rd Place",
  FINAL: "Final",
};

const GROUPS = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J", "K", "L"];

export default async function MatchesPage() {
  const competition = await getCompetitionAction();

  const [matches, teams] = await Promise.all([
    getMatchesAction(competition?.id),
    getTeamsAction(),
  ]);

  const teamMap = new Map(teams.map((t) => [t.id, t]));

  const groupMatches = matches.filter((m) => m.stage === "GROUP");
  const knockoutMatches = matches.filter((m) => m.stage !== "GROUP");

  const knockoutStages = ["ROUND_OF_32", "ROUND_OF_16", "QUARTER_FINAL", "SEMI_FINAL", "THIRD_PLACE", "FINAL"];

  function teamLabel(teamId: string | null, placeholder?: string | null): string {
    if (teamId) {
      const team = teamMap.get(teamId);
      return team ? `${team.code}` : "TBD";
    }
    return placeholder ?? "TBD";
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
                      <div
                        key={match.id}
                        className="flex items-center justify-between text-sm"
                      >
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
                {GROUPS.map((group) => {
                  const gMatches = groupMatches.filter((m) => m.group === group);
                  const stats = new Map<string, { pts: number; gd: number; gf: number }>();

                  const groupTeams = teams.filter((t) => t.group === group);
                  for (const t of groupTeams) {
                    stats.set(t.id, { pts: 0, gd: 0, gf: 0 });
                  }

                  for (const m of gMatches) {
                    if (m.homeScore === null || m.awayScore === null || !m.homeTeamId || !m.awayTeamId) continue;
                    const h = stats.get(m.homeTeamId) ?? { pts: 0, gd: 0, gf: 0 };
                    const a = stats.get(m.awayTeamId) ?? { pts: 0, gd: 0, gf: 0 };
                    h.gf += m.homeScore; h.gd += m.homeScore - m.awayScore;
                    a.gf += m.awayScore; a.gd += m.awayScore - m.homeScore;
                    if (m.homeScore > m.awayScore) h.pts += 3;
                    else if (m.homeScore < m.awayScore) a.pts += 3;
                    else { h.pts += 1; a.pts += 1; }
                    stats.set(m.homeTeamId, h);
                    stats.set(m.awayTeamId, a);
                  }

                  const sorted = Array.from(stats.entries())
                    .map(([id, s]) => ({ id, ...s }))
                    .sort((a, b) => b.pts - a.pts || b.gd - a.gd || b.gf - a.gf);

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
                            <TableRow key={t.id}>
                              <TableCell className="text-xs">{i + 1}</TableCell>
                              <TableCell className="text-xs font-medium">
                                {teamLabel(t.id)}
                              </TableCell>
                              <TableCell className="text-center text-xs">{t.pts}</TableCell>
                              <TableCell className="text-center text-xs">{t.gd}</TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="knockout" className="space-y-4">
          {knockoutStages.map((stage) => {
            const stageMatches = knockoutMatches.filter((m) => m.stage === stage);
            if (stageMatches.length === 0) return null;

            return (
              <Card key={stage}>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm">{STAGE_LABELS[stage] ?? stage}</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  {stageMatches.map((match) => (
                    <div
                      key={match.id}
                      className="flex items-center justify-between text-sm"
                    >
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
