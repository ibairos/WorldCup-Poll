import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getCompetitionAction, getMatchesAction } from "@/app/poll/actions";
import { EnterResultForm } from "@/components/admin/enter-result-form";

export const dynamic = "force-dynamic";

export default async function AdminResultsPage() {
  const competition = await getCompetitionAction();
  const matches = await getMatchesAction(competition?.id);

  const matchOptions = matches
    .map((m) => ({
      id: m.id,
      matchNumber: m.matchNumber,
      stage: m.stage,
      group: m.group,
      datetime: m.datetime.toISOString(),
      homeLabel: m.homeTeam?.code ?? m.placeholderHome ?? "TBD",
      awayLabel: m.awayTeam?.code ?? m.placeholderAway ?? "TBD",
      homeScore: m.homeScore,
      awayScore: m.awayScore,
      hasTeams: m.stage === "GROUP" || (!!m.homeTeamId && !!m.awayTeamId),
      hasResult: m.homeScore !== null,
    }))
    .sort((a, b) => new Date(a.datetime).getTime() - new Date(b.datetime).getTime());

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Enter Match Results</h1>
        <p className="text-muted-foreground">
          Select a match and enter the final score. Scoring will auto-trigger.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Match Result</CardTitle>
          <CardDescription>
            Choose a match from the dropdown and enter the score.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <EnterResultForm matches={matchOptions} />
        </CardContent>
      </Card>
    </div>
  );
}
