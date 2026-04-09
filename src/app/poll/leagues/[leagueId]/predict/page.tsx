import { redirect, notFound } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { getCompetitionAction, getMatchesAction, getTeamsAction, getPlayersAction } from "@/app/poll/actions";
import { PredictionWizard } from "@/components/prediction-wizard/prediction-wizard";

export const dynamic = "force-dynamic";

interface PredictPageProps {
  params: Promise<{ leagueId: string }>;
}

export default async function PredictPage({ params }: PredictPageProps) {
  const { leagueId } = await params;
  const session = await auth();

  if (!session?.user?.id) {
    redirect("/login");
  }

  const membership = await prisma.leagueMembership.findUnique({
    where: { userId_leagueId: { userId: session.user.id, leagueId } },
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
      />
    </div>
  );
}
