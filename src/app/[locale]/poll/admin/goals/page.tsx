import { getTranslations } from "next-intl/server";
import { getMatchesAction, getPlayersAction, getCompetitionAction } from "@/app/[locale]/poll/actions";
import { teamDisplayName } from "@/lib/team-display";
import { EnterGoalsForm } from "@/components/admin/enter-goals-form";

export const dynamic = "force-dynamic";

export default async function GoalsPage() {
  const t = await getTranslations("admin");
  const tTeams = await getTranslations("teams");

  const competition = await getCompetitionAction();

  const [matches, players] = await Promise.all([
    getMatchesAction(competition?.id),
    getPlayersAction(),
  ]);

  const matchOptions = matches.map((m) => ({
    id: m.id,
    matchNumber: m.matchNumber,
    stage: m.stage,
    homeTeamCode: m.homeTeam?.code ?? null,
    awayTeamCode: m.awayTeam?.code ?? null,
    homeTeamLabel: m.homeTeam ? teamDisplayName(tTeams(m.homeTeam.code), m.homeTeam.code) : null,
    awayTeamLabel: m.awayTeam ? teamDisplayName(tTeams(m.awayTeam.code), m.awayTeam.code) : null,
    homeScore: m.homeScore,
    awayScore: m.awayScore,
  }));

  const playerOptions = players.map((p) => ({
    id: p.id,
    name: p.name,
    number: p.number,
    teamId: p.teamId,
    teamCode: p.team.code,
    teamLabel: teamDisplayName(tTeams(p.team.code), p.team.code),
  }));

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{t("goalsPageTitle")}</h1>
        <p className="text-muted-foreground">{t("goalsPageSubtitle")}</p>
      </div>

      <EnterGoalsForm matches={matchOptions} players={playerOptions} />
    </div>
  );
}
