import { ClipboardList, Users, Lock, Goal, Trophy, RefreshCw } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Link } from "@/i18n/navigation";
import { SyncSquadsButton } from "@/components/admin/sync-squads-button";

export default async function AdminPage() {
  const t = await getTranslations("admin");

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{t("title")}</h1>
        <p className="text-muted-foreground">
          {t("subtitle")}
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ClipboardList className="size-4" />
              {t("matchResults")}
            </CardTitle>
            <CardDescription>{t("matchResultsDescription")}</CardDescription>
          </CardHeader>
          <CardContent>
            <Link href="/poll/admin/results" className={cn(buttonVariants({ size: "sm" }), "w-full")}>
              {t("enterResults")}
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Users className="size-4" />
              {t("leaguesTitle")}
            </CardTitle>
            <CardDescription>{t("leaguesDescription")}</CardDescription>
          </CardHeader>
          <CardContent>
            <Link href="/poll/admin/leagues" className={cn(buttonVariants({ size: "sm" }), "w-full")}>
              {t("manageLeagues")}
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Lock className="size-4" />
              {t("competitionTitle")}
            </CardTitle>
            <CardDescription>{t("competitionDescription")}</CardDescription>
          </CardHeader>
          <CardContent>
            <Link href="/poll/admin/competition" className={cn(buttonVariants({ size: "sm" }), "w-full")}>
              {t("manageCompetition")}
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Goal className="size-4" />
              {t("goalsTitle")}
            </CardTitle>
            <CardDescription>{t("goalsDescription")}</CardDescription>
          </CardHeader>
          <CardContent>
            <Link href="/poll/admin/goals" className={cn(buttonVariants({ size: "sm" }), "w-full")}>
              {t("manageGoals")}
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Trophy className="size-4" />
              {t("tournamentResults")}
            </CardTitle>
            <CardDescription>{t("tournamentResultsDescription")}</CardDescription>
          </CardHeader>
          <CardContent>
            <Link href="/poll/admin/tournament" className={cn(buttonVariants({ size: "sm" }), "w-full")}>
              {t("setResults")}
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <RefreshCw className="size-4" />
              {t("syncSquadsTitle")}
            </CardTitle>
            <CardDescription>{t("syncSquadsCardDescription")}</CardDescription>
          </CardHeader>
          <CardContent>
            <SyncSquadsButton />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
