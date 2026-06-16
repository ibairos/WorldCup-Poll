import { notFound } from "next/navigation";
import { getTranslations, getLocale } from "next-intl/server";
import { Link, redirect } from "@/i18n/navigation";
import { requireAuth } from "@/lib/auth-utils";
import { isCompetitionLocked, isKnockoutReentryOpen } from "@/lib/action-utils";
import { getCompetitionAction, getMatchesAction, getTeamsAction, getPlayersAction, getMembershipWithPredictionsAction } from "@/app/[locale]/poll/actions";
import { getCupPredictionAction } from "@/app/[locale]/poll/predictions/actions";
import { PredictionWizard } from "@/components/prediction-wizard/prediction-wizard";
import type { InitialPrediction, MatchScoreEntry } from "@/components/prediction-wizard/types";

export const dynamic = "force-dynamic";

interface PredictPageProps {
  params: Promise<{ leagueId: string }>;
}

export default async function PredictPage({ params }: PredictPageProps) {
  const { leagueId } = await params;
  const t = await getTranslations("predictions");

  try { await requireAuth(); } catch { const locale = await getLocale(); redirect({ href: "/login", locale }); }

  const membership = await getMembershipWithPredictionsAction(leagueId);

  if (!membership) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 py-16">
        <h1 className="text-2xl font-bold">{t("makePredictions")}</h1>
        <p className="text-muted-foreground">{t("notMemberPredict")}</p>
        <Link href="/poll/leagues" className="text-primary underline">{t("browseLeagues")}</Link>
      </div>
    );
  }

  const competition = await getCompetitionAction();
  if (!competition) { notFound(); }

  const locked = isCompetitionLocked(competition);
  const knockoutReentryOnly = locked && isKnockoutReentryOpen(competition);

  // Fully locked (and no knockout re-entry window) → redirect away.
  if (locked && !knockoutReentryOnly) {
    const locale = await getLocale();
    redirect({ href: `/poll/leagues/${leagueId}`, locale });
  }

  const [matches, teams, players] = await Promise.all([
    getMatchesAction(competition.id), getTeamsAction(), getPlayersAction(),
  ]);

  const serializedMatches = matches.map((m) => ({
    id: m.id, matchNumber: m.matchNumber, stage: m.stage, group: m.group,
    homeTeamId: m.homeTeamId, awayTeamId: m.awayTeamId,
    placeholderHome: m.placeholderHome, placeholderAway: m.placeholderAway,
    homeTeam: m.homeTeam, awayTeam: m.awayTeam,
  }));

  let initialPrediction: InitialPrediction | undefined;
  const existingCupPrediction = membership.cupPredictions.find((cp) => cp.competitionId === competition.id);

  if (existingCupPrediction) {
    const result = await getCupPredictionAction(existingCupPrediction.id);
    if (result.data) {
      const matchScores: Record<string, MatchScoreEntry> = {};
      const knockoutAdvancers: Record<string, string> = {};
      for (const mp of result.data.matchPredictions) {
        matchScores[mp.match.id] = { homeScore: mp.predictedHomeScore, awayScore: mp.predictedAwayScore };
        if (mp.predictedAdvancingTeamId) { knockoutAdvancers[mp.match.id] = mp.predictedAdvancingTeamId; }
      }
      const goldenBootPick = result.data.tournamentPredictions.find((tp) => tp.type === "GOLDEN_BOOT");
      const goldenBallPick = result.data.tournamentPredictions.find((tp) => tp.type === "GOLDEN_BALL");
      initialPrediction = {
        matchScores, knockoutAdvancers,
        goldenBootPlayerId: goldenBootPick?.player?.id ?? "",
        goldenBallPlayerId: goldenBallPick?.player?.id ?? "",
      };
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{t("makePredictions")}</h1>
        <p className="text-muted-foreground">{t("makePredictionsSubtitle")}</p>
      </div>
      {knockoutReentryOnly && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-700 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-400">
          {t("knockoutReentryNotice")}
        </div>
      )}
      <PredictionWizard leagueId={leagueId} competitionId={competition.id}
        matches={serializedMatches} teams={teams} players={players} initialPrediction={initialPrediction}
        knockoutReentryOnly={knockoutReentryOnly} />
    </div>
  );
}
