import { getTranslations } from "next-intl/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { getCompetitionAction, getMatchesAction, getTeamsAction } from "@/app/[locale]/poll/actions";
import { GROUPS } from "@/lib/constants";
import { computeGroupStandingsFromScores } from "@/lib/prediction-utils";
import type { MatchScore } from "@/lib/prediction-utils";
import { teamDisplayName, translatePlaceholder } from "@/lib/team-display";
import { MatchesKnockoutBracket } from "./matches-knockout-bracket";

export const dynamic = "force-dynamic";

export default async function MatchesPage() {
  const t = await getTranslations("matches");
  const tc = await getTranslations("common");
  const tTeams = await getTranslations("teams");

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
      return team ? teamDisplayName(tTeams(team.code), team.code) : tc("tbd");
    }
    return tc("tbd");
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

  const knockoutData = knockoutMatches.map((m) => ({
    id: m.id,
    matchNumber: m.matchNumber,
    stage: m.stage,
    homeTeamId: m.homeTeamId,
    awayTeamId: m.awayTeamId,
    placeholderHome: m.placeholderHome,
    placeholderAway: m.placeholderAway,
    homeScore: m.homeScore ?? undefined,
    awayScore: m.awayScore ?? undefined,
    homePenaltyScore: m.homePenaltyScore,
    awayPenaltyScore: m.awayPenaltyScore,
  }));

  const teamLabels: Record<string, string> = {};
  for (const [id, team] of teamMap) {
    teamLabels[id] = teamDisplayName(tTeams(team.code), team.code);
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{t("title")}</h1>
        <p className="text-muted-foreground">
          {t("subtitle", { competition: competition?.name ?? "" })}
        </p>
      </div>

      <Tabs defaultValue="groups">
        <TabsList>
          <TabsTrigger value="groups">{t("groupStage")}</TabsTrigger>
          <TabsTrigger value="knockout">{t("knockout")}</TabsTrigger>
        </TabsList>

        <TabsContent value="groups" className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {GROUPS.map((group) => {
              const gMatches = groupMatches.filter((m) => m.group === group);
              return (
                <Card key={group}>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm">{t("group", { letter: group })}</CardTitle>
                  </CardHeader>
                  <CardContent className="divide-y divide-border">
                    {gMatches.map((match) => (
                      <div key={match.id} className="py-2.5 first:pt-0 last:pb-0">
                        <div className="flex items-center justify-between text-sm">
                          <span className="flex-1 text-right font-medium">
                            {teamLabel(match.homeTeamId)}
                          </span>
                          <span className="mx-2 shrink-0 min-w-[3rem] text-center">
                            {match.homeScore !== null && match.awayScore !== null ? (
                              <Badge variant="default">
                                {match.homeScore} – {match.awayScore}
                              </Badge>
                            ) : (
                              <span className="text-muted-foreground">{tc("vs")}</span>
                            )}
                          </span>
                          <span className="flex-1 font-medium">
                            {teamLabel(match.awayTeamId)}
                          </span>
                        </div>
                        <p className="mt-0.5 text-center text-xs text-muted-foreground">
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
              <CardTitle className="text-base">{t("groupStandings")}</CardTitle>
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
                  const teamCodeById = new Map(teams.map((t) => [t.id, t.code]));
                  const allStandings = computeGroupStandingsFromScores(scores, teamCodeById);

                  return GROUPS.map((group) => {
                    const standings = allStandings.get(group) ?? [];
                    const groupTeamIds = teams.filter((t) => t.group === group).map((t) => t.id);
                    const standingIds = new Set(standings.map((s) => s.teamId));
                    const unranked = groupTeamIds
                      .filter((id) => !standingIds.has(id))
                      .map((id) => ({
                        teamId: id,
                        teamCode: teamCodeById.get(id) ?? id,
                        points: 0,
                        goalDifference: 0,
                        goalsScored: 0,
                        goalsAgainst: 0,
                      }));
                    const sorted = [...standings, ...unranked];

                    return (
                      <div key={group}>
                        <p className="mb-1 text-xs font-semibold text-muted-foreground">
                          {t("group", { letter: group })}
                        </p>
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead className="w-8">#</TableHead>
                              <TableHead>{t("team")}</TableHead>
                              <TableHead className="w-8 text-center">{t("p")}</TableHead>
                              <TableHead className="w-8 text-center">{t("gd")}</TableHead>
                              <TableHead className="w-8 text-center">{t("ga")}</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {sorted.map((team, i) => (
                              <TableRow key={team.teamId}>
                                <TableCell className="text-xs">{i + 1}</TableCell>
                                <TableCell className="text-xs font-medium">
                                  {teamLabel(team.teamId)}
                                </TableCell>
                                <TableCell className="text-center text-xs">{team.points}</TableCell>
                                <TableCell className="text-center text-xs">{team.goalDifference}</TableCell>
                                <TableCell className="text-center text-xs">{team.goalsAgainst}</TableCell>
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
          <Card>
            <CardContent className="pt-6">
              <MatchesKnockoutBracket
                knockoutMatches={knockoutData}
                teamLabels={teamLabels}
              />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
