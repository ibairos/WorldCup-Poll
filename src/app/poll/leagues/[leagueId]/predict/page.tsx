import { redirect, notFound } from "next/navigation";
import { requireAuth } from "@/lib/auth-utils";
import { prisma } from "@/lib/prisma";
import { getCompetitionAction, getMatchesAction, getTeamsAction, getPlayersAction } from "@/app/poll/actions";
import { getCupPredictionAction } from "@/app/poll/predictions/actions";
import { PredictionWizard } from "@/components/prediction-wizard/prediction-wizard";
import type { InitialPrediction, MatchScoreEntry } from "@/components/prediction-wizard/types";

export const dynamic = "force-dynamic";

interface PredictPageProps {
  params: Promise<{ leagueId: string }>;
}

export default async function PredictPage({ params }: PredictPageProps) {
  const { leagueId } = await params;

  let user: { id: string };
  try {
    user = await requireAuth();
  } catch {
    redirect("/login");
  }

  const membership = await prisma.leagueMembership.findUnique({
    where: { userId_leagueId: { userId: user.id, leagueId } },
    include: {
      cupPredictions: {
        select: { id: true, competitionId: true },
      },
    },
  });

  if (!membership) {
    notFound();
  }

  const competition = await getCompetitionAction();
  if (!competition) {
    notFound();
  }

  const isLocked = competition.predictionsLockedAt
    ? new Date(competition.predictionsLockedAt) <= new Date()
    : false;

  if (isLocked) {
    redirect(`/poll/leagues/${leagueId}`);
  }

  const [matches, teams, players] = await Promise.all([
    getMatchesAction(competition.id),
    getTeamsAction(),
    getPlayersAction(),
  ]);

  const serializedMatches = matches.map((m) => ({
    id: m.id,
    matchNumber: m.matchNumber,
    stage: m.stage,
    group: m.group,
    homeTeamId: m.homeTeamId,
    awayTeamId: m.awayTeamId,
    placeholderHome: m.placeholderHome,
    placeholderAway: m.placeholderAway,
    homeTeam: m.homeTeam,
    awayTeam: m.awayTeam,
  }));

  let initialPrediction: InitialPrediction | undefined;
  const existingCupPrediction = membership.cupPredictions.find(
    (cp) => cp.competitionId === competition.id
  );

  if (existingCupPrediction) {
    const result = await getCupPredictionAction(existingCupPrediction.id);
    if (result.data) {
      const matchScores: Record<string, MatchScoreEntry> = {};
      for (const mp of result.data.matchPredictions) {
        matchScores[mp.match.id] = {
          homeScore: mp.predictedHomeScore,
          awayScore: mp.predictedAwayScore,
        };
      }

      const goldenBootPick = result.data.tournamentPredictions.find(
        (tp) => tp.type === "GOLDEN_BOOT"
      );
      const goldenBallPick = result.data.tournamentPredictions.find(
        (tp) => tp.type === "GOLDEN_BALL"
      );

      initialPrediction = {
        matchScores,
        goldenBootPlayerId: goldenBootPick?.player?.id ?? "",
        goldenBallPlayerId: goldenBallPick?.player?.id ?? "",
      };
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Make Your Predictions</h1>
        <p className="text-muted-foreground">
          Predict all 104 match scores and tournament awards.
        </p>
      </div>

      <PredictionWizard
        leagueId={leagueId}
        competitionId={competition.id}
        matches={serializedMatches}
        teams={teams}
        players={players}
        initialPrediction={initialPrediction}
      />
    </div>
  );
}
