import { Users } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Link } from "@/i18n/navigation";
import { getCompetitionAction, getMyLeaguesAction, getAllLeaguesAction } from "@/app/[locale]/poll/actions";
import { JoinLeagueForm } from "@/components/join-league-form";
import { CreateLeagueForm } from "@/components/admin/create-league-form";

export const dynamic = "force-dynamic";

export default async function LeaguesPage() {
  const t = await getTranslations("leagues");
  const ta = await getTranslations("admin");

  const competition = await getCompetitionAction();

  const [myLeagues, allLeagues] = await Promise.all([
    getMyLeaguesAction(competition?.id),
    getAllLeaguesAction(),
  ]);

  const myLeagueIds = new Set(myLeagues.map((l) => l.leagueId));
  const availableLeagues = allLeagues.filter((l) => !myLeagueIds.has(l.id));

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{t("title")}</h1>
        <p className="text-muted-foreground">
          {t("subtitle")}
        </p>
      </div>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold">{t("myLeagues")}</h2>
        {myLeagues.length === 0 ? (
          <Card>
            <CardContent className="py-8 text-center">
              <Users className="mx-auto mb-2 size-8 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">
                {t("noLeaguesJoined")}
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
                    {t("playingAs", { count: league.memberCount, name: league.displayName })}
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
                    {t("viewLeague")}
                  </Link>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>

      <Separator />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{ta("createLeague")}</CardTitle>
          <CardDescription>{ta("createLeagueDescription")}</CardDescription>
        </CardHeader>
        <CardContent>
          <CreateLeagueForm />
        </CardContent>
      </Card>

      <Separator />

      <section className="space-y-4">
        <h2 className="text-lg font-semibold">{t("joinLeague")}</h2>

        {availableLeagues.length === 0 ? (
          <Card>
            <CardContent className="py-8 text-center">
              <p className="text-sm text-muted-foreground">
                {allLeagues.length === 0
                  ? t("noLeaguesCreated")
                  : t("alreadyInAll")}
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
