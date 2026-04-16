import { getTranslations } from "next-intl/server";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getCompetitionAction, getMatchesAction, getTeamsAction } from "@/app/[locale]/poll/actions";
import { teamDisplayName, translatePlaceholder } from "@/lib/team-display";
import { EnterResultForm } from "@/components/admin/enter-result-form";

export const dynamic = "force-dynamic";

export default async function AdminResultsPage() {
  const t = await getTranslations("admin");
  const tc = await getTranslations("common");
  const tTeams = await getTranslations("teams");
  const tPh = await getTranslations("placeholders");

  const competition = await getCompetitionAction();
  const [matches, allTeams] = await Promise.all([
    getMatchesAction(competition?.id),
    getTeamsAction(),
  ]);

  const teamOptions = allTeams.map((team) => ({
    id: team.id,
    label: teamDisplayName(tTeams(team.code), team.code),
    code: team.code,
  }));

  const matchOptions = matches
    .map((m) => ({
      id: m.id,
      matchNumber: m.matchNumber,
      stage: m.stage,
      group: m.group,
      datetime: m.datetime.toISOString(),
      homeLabel: m.homeTeam ? teamDisplayName(tTeams(m.homeTeam.code), m.homeTeam.code) : (m.placeholderHome ? translatePlaceholder(m.placeholderHome, tPh) : tc("tbd")),
      awayLabel: m.awayTeam ? teamDisplayName(tTeams(m.awayTeam.code), m.awayTeam.code) : (m.placeholderAway ? translatePlaceholder(m.placeholderAway, tPh) : tc("tbd")),
      homeScore: m.homeScore,
      awayScore: m.awayScore,
      homeTeamId: m.homeTeamId,
      awayTeamId: m.awayTeamId,
      hasTeams: m.stage === "GROUP" || (!!m.homeTeamId && !!m.awayTeamId),
      hasResult: m.homeScore !== null,
    }))
    .sort((a, b) => new Date(a.datetime).getTime() - new Date(b.datetime).getTime());

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{t("enterMatchResults")}</h1>
        <p className="text-muted-foreground">{t("enterMatchResultsSubtitle")}</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("matchResult")}</CardTitle>
          <CardDescription>{t("chooseMatchDescription")}</CardDescription>
        </CardHeader>
        <CardContent>
          <EnterResultForm matches={matchOptions} teams={teamOptions} />
        </CardContent>
      </Card>
    </div>
  );
}
