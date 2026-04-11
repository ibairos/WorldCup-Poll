import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getAllLeaguesAction } from "@/app/poll/actions";
import { CreateLeagueForm } from "@/components/admin/create-league-form";
import { LeagueAdminCard } from "@/components/admin/league-admin-card";

export const dynamic = "force-dynamic";

export default async function AdminLeaguesPage() {
  const leagues = await getAllLeaguesAction();

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Manage Leagues</h1>
        <p className="text-muted-foreground">
          Create new leagues for users to join.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Create League</CardTitle>
          <CardDescription>
            Create a new league with a name and password.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <CreateLeagueForm />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Existing Leagues</CardTitle>
          <CardDescription>
            {leagues.length} leagues created
          </CardDescription>
        </CardHeader>
        <CardContent>
          {leagues.length === 0 ? (
            <p className="text-sm text-muted-foreground">No leagues yet.</p>
          ) : (
            <div className="space-y-2">
              {leagues.map((league) => (
                <LeagueAdminCard key={league.id} league={league} />
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
