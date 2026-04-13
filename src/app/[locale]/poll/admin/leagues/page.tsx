import { getTranslations } from "next-intl/server";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getAllLeaguesAction } from "@/app/[locale]/poll/actions";
import { CreateLeagueForm } from "@/components/admin/create-league-form";
import { LeagueAdminCard } from "@/components/admin/league-admin-card";

export const dynamic = "force-dynamic";

export default async function AdminLeaguesPage() {
  const t = await getTranslations("admin");

  const leagues = await getAllLeaguesAction();

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{t("manageLeaguesTitle")}</h1>
        <p className="text-muted-foreground">{t("manageLeaguesSubtitle")}</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("createLeague")}</CardTitle>
          <CardDescription>{t("createLeagueDescription")}</CardDescription>
        </CardHeader>
        <CardContent>
          <CreateLeagueForm />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("existingLeagues")}</CardTitle>
          <CardDescription>{t("leaguesCreated", { count: leagues.length })}</CardDescription>
        </CardHeader>
        <CardContent>
          {leagues.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("noLeaguesYet")}</p>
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
