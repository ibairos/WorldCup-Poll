import Link from "next/link";
import { Users, ArrowRight } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { getMyLeaguesAction, getAllLeaguesAction } from "@/app/poll/actions";
import { JoinLeagueForm } from "@/components/join-league-form";

export const dynamic = "force-dynamic";

export default async function LeaguesPage() {
  const [myLeagues, allLeagues] = await Promise.all([
    getMyLeaguesAction(),
    getAllLeaguesAction(),
  ]);

  const myLeagueIds = new Set(myLeagues.map((l) => l.leagueId));
  const availableLeagues = allLeagues.filter((l) => !myLeagueIds.has(l.id));

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Leagues</h1>
        <p className="text-muted-foreground">
          Join a league and start making your predictions.
        </p>
      </div>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold">My Leagues</h2>
        {myLeagues.length === 0 ? (
          <Card>
            <CardContent className="py-8 text-center">
              <Users className="mx-auto mb-2 size-8 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">
                You haven&apos;t joined any leagues yet. Browse below to join one.
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {myLeagues.map((league) => (
              <Card key={league.leagueId}>
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-base">{league.leagueName}</CardTitle>
                    <Badge variant="secondary">{league.role}</Badge>
                  </div>
                  <CardDescription>
                    {league.memberCount} members · Playing as {league.displayName}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <Link
                    href={`/poll/leagues/${league.leagueId}`}
                    className={cn(
                      buttonVariants({ variant: "outline", size: "sm" }),
                      "w-full"
                    )}
                  >
                    View League
                    <ArrowRight className="ml-1 size-3" />
                  </Link>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>

      <Separator />

      <section className="space-y-4">
        <h2 className="text-lg font-semibold">Join a League</h2>
        {availableLeagues.length === 0 ? (
          <Card>
            <CardContent className="py-8 text-center">
              <p className="text-sm text-muted-foreground">
                {allLeagues.length === 0
                  ? "No leagues have been created yet. Ask an admin to create one."
                  : "You are already a member of all available leagues."}
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {availableLeagues.map((league) => (
              <Card key={league.id}>
                <CardHeader className="pb-2">
                  <CardTitle className="text-base">{league.name}</CardTitle>
                  <CardDescription>{league.memberCount} members</CardDescription>
                </CardHeader>
                <CardContent>
                  <JoinLeagueForm leagueId={league.id} leagueName={league.name} />
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
