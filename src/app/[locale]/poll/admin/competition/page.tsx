import { getTranslations } from "next-intl/server";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getCompetitionAction } from "@/app/[locale]/poll/actions";
import { isCompetitionLocked, isKnockoutReentryOpen } from "@/lib/action-utils";
import { CompetitionControls } from "@/components/admin/competition-controls";

export const dynamic = "force-dynamic";

export default async function AdminCompetitionPage() {
  const t = await getTranslations("admin");

  const competition = await getCompetitionAction();

  if (!competition) {
    return (
      <div className="flex flex-col gap-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{t("competitionTitle")}</h1>
          <p className="text-muted-foreground">{t("noCompetition")}</p>
        </div>
      </div>
    );
  }

  const isLocked = isCompetitionLocked(competition);
  const isKnockoutReentry = isKnockoutReentryOpen(competition);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{t("competitionSettings")}</h1>
        <p className="text-muted-foreground">{t("competitionSettingsSubtitle")}</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("predictionControls")}</CardTitle>
          <CardDescription>{t("predictionControlsDescription")}</CardDescription>
        </CardHeader>
        <CardContent>
          <CompetitionControls
            competitionId={competition.id}
            competitionName={competition.name}
            isLocked={isLocked}
            isKnockoutReentryOpen={isKnockoutReentry}
          />
        </CardContent>
      </Card>
    </div>
  );
}
