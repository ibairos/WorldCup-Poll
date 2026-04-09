import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getCompetitionAction } from "@/app/poll/actions";
import { CompetitionControls } from "@/components/admin/competition-controls";

export const dynamic = "force-dynamic";

export default async function AdminCompetitionPage() {
  const competition = await getCompetitionAction();

  if (!competition) {
    return (
      <div className="flex flex-col gap-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Competition</h1>
          <p className="text-muted-foreground">No competition found.</p>
        </div>
      </div>
    );
  }

  const isLocked = competition.predictionsLockedAt
    ? new Date(competition.predictionsLockedAt) <= new Date()
    : false;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Competition Settings</h1>
        <p className="text-muted-foreground">
          Manage prediction lock status and rescoring.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Prediction Controls</CardTitle>
          <CardDescription>
            Lock predictions before the tournament starts, or unlock to allow changes.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <CompetitionControls
            competitionId={competition.id}
            competitionName={competition.name}
            isLocked={isLocked}
          />
        </CardContent>
      </Card>
    </div>
  );
}
