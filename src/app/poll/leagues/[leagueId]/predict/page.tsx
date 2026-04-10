import Link from "next/link";
import { redirect, notFound } from "next/navigation";
import { requireAuth } from "@/lib/auth-utils";
import { isCompetitionLocked } from "@/lib/action-utils";
import { getCompetitionAction, getMatchesAction, getTeamsAction, getPlayersAction, getMembershipWithPredictionsAction } from "@/app/poll/actions";
import { getCupPredictionAction } from "@/app/poll/predictions/actions";
import { PredictionWizard } from "@/components/prediction-wizard/prediction-wizard";
import type { InitialPrediction, MatchScoreEntry } from "@/components/prediction-wizard/types";

export const dynamic = "force-dynamic";

interface PredictPageProps {
  params: Promise<{ leagueId: string }>;
}

export default async function PredictPage({ params }: PredictPageProps) {
  const { leagueId } = await params;

  try {
    await requireAuth();
  } catch {
    redirect("/login");
  }

  const membership = await getMembershipWithPredictionsAction(leagueId);

  if (!membership) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 py-16">
        <h1 className="text-2xl font-bold">Not a Member</h1>
        <p className="text-muted-foreground">
          You must be a member of this league to make predictions.
        </p>
        <Link href="/poll/leagues" className="text-primary underline">
          Browse Leagues
        </Link>
      </div>
    );
  }

  const competition = await getCompetitionAction();
  if (!competition) {
    notFound();
  }

  const isLocked = isCompetitionLocked(competition);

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
      const knockoutAdvancers: Record<string, string> = {};
      for (const mp of result.data.matchPredictions) {
        matchScores[mp.match.id] = {
          homeScore: mp.predictedHomeScore,
          awayScore: mp.predictedAwayScore,
        };
        if (mp.predictedAdvancingTeamId) {
          knockoutAdvancers[mp.match.id] = mp.predictedAdvancingTeamId;
        }
      }

      const goldenBootPick = result.data.tournamentPredictions.find(
        (tp) => tp.type === "GOLDEN_BOOT"
      );
      const goldenBallPick = result.data.tournamentPredictions.find(
        (tp) => tp.type === "GOLDEN_BALL"
      );

      initialPrediction = {
        matchScores,
        knockoutAdvancers,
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
