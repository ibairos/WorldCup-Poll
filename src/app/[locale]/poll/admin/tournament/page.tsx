import { getTranslations } from "next-intl/server";
import { getCompetitionAction, getTeamsAction, getPlayersAction } from "@/app/[locale]/poll/actions";
import { SetTournamentResultForm } from "@/components/admin/set-tournament-result-form";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function AdminTournamentPage() {
  const t = await getTranslations("admin");

  const competition = await getCompetitionAction();

  if (!competition) {
    return (
      <div className="flex flex-col gap-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{t("tournamentResultsTitle")}</h1>
          <p className="text-muted-foreground">{t("noCompetition")}</p>
        </div>
      </div>
    );
  }

  const [teams, players, existingResults] = await Promise.all([
    getTeamsAction(),
    getPlayersAction(),
    prisma.tournamentResult.findMany({
      where: { competitionId: competition.id },
      include: {
        team: { select: { id: true, name: true, code: true } },
        player: { select: { id: true, name: true } },
      },
    }),
  ]);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{t("tournamentResultsTitle")}</h1>
        <p className="text-muted-foreground">{t("tournamentResultsSubtitle")}</p>
      </div>

      <SetTournamentResultForm
        competitionId={competition.id}
        teams={teams}
        players={players}
        existingResults={existingResults.map((r) => ({
          id: r.id,
          type: r.type,
          team: r.team,
          player: r.player,
        }))}
      />
    </div>
  );
}
