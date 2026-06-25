import { useTranslations } from "next-intl";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export default function RulesPage() {
  const t = useTranslations("rules");
  const ts = useTranslations("stages");

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{t("title")}</h1>
        <p className="text-muted-foreground">{t("subtitle")}</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">🏆 {t("howItWorksTitle")}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm text-muted-foreground">
          <p>{t("howItWorksP1")}</p>
          <p>{t("howItWorksP2")}</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">📝 {t("whatYouPredictTitle")}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <ul className="list-disc space-y-2 pl-5 text-muted-foreground">
            <li><strong>{t("predict104")}</strong> — {t("predict104Detail")}</li>
            <li><strong>{t("predictDraws")}</strong> — {t("predictDrawsDetail")}</li>
            <li><strong>{t("predictGoldenBoot")}</strong> — {t("predictGoldenBootDetail")}</li>
            <li><strong>{t("predictGoldenBall")}</strong> — {t("predictGoldenBallDetail")}</li>
          </ul>
          <div className="rounded-lg border border-blue-200 bg-blue-50 p-3 text-xs text-blue-700 dark:border-blue-900 dark:bg-blue-950/30 dark:text-blue-400">
            💡 {t("autoDerivedNote")}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">📊 {t("scoringTitle")}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <div>
            <h3 className="mb-2 text-sm font-semibold">{t("matchPredictionsTitle")}</h3>
            <p className="mb-3 text-xs text-muted-foreground">{t("matchPredictionsDesc")}</p>
            <div className="mb-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-700 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-400">
              ⚠️ {t("knockoutTeamMatchNote")}
            </div>

            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("stage")}</TableHead>
                    <TableHead className="text-center">{t("correctOutcome")}</TableHead>
                    <TableHead className="text-center">{t("exactScore")}</TableHead>
                    <TableHead className="text-center">{t("maxPerMatch")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {([
                    { stageKey: "GROUP", outcome: 1, exact: 2, max: 3 },
                    { stageKey: "ROUND_OF_32", outcome: 1, exact: 2, max: 3 },
                    { stageKey: "ROUND_OF_16", outcome: 2, exact: 3, max: 5 },
                    { stageKey: "QUARTER_FINAL", outcome: 2, exact: 4, max: 6 },
                    { stageKey: "SEMI_FINAL", outcome: 3, exact: 4, max: 7 },
                    { stageKey: "THIRD_PLACE", outcome: 2, exact: 3, max: 5 },
                    { stageKey: "FINAL", outcome: 3, exact: 5, max: 8 },
                  ] as const).map((row) => (
                    <TableRow key={row.stageKey}>
                      <TableCell className="font-medium">{ts(row.stageKey)}</TableCell>
                      <TableCell className="text-center">{row.outcome}</TableCell>
                      <TableCell className="text-center">+{row.exact}</TableCell>
                      <TableCell className="text-center">
                        <Badge variant="secondary">{row.max}</Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>

          <div>
            <h3 className="mb-2 text-sm font-semibold">{t("advancementTitle")}</h3>
            <p className="mb-3 text-xs text-muted-foreground">{t("advancementDesc")}</p>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("stage")}</TableHead>
                    <TableHead className="text-center">{t("pointsPerTeam")}</TableHead>
                    <TableHead className="text-center">{t("teamsCount")}</TableHead>
                    <TableHead className="text-center">{t("maxPoints")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {([
                    { stageKey: "ROUND_OF_32", pts: 1, teams: 32, max: 32 },
                    { stageKey: "ROUND_OF_16", pts: 2, teams: 16, max: 32 },
                    { stageKey: "QUARTER_FINAL", pts: 3, teams: 8, max: 24 },
                    { stageKey: "SEMI_FINAL", pts: 4, teams: 4, max: 16 },
                    { stageKey: "FINAL", pts: 5, teams: 2, max: 10 },
                  ] as const).map((row) => (
                    <TableRow key={row.stageKey}>
                      <TableCell className="font-medium">{ts(row.stageKey)}</TableCell>
                      <TableCell className="text-center">{row.pts}</TableCell>
                      <TableCell className="text-center">{row.teams}</TableCell>
                      <TableCell className="text-center">
                        <Badge variant="secondary">{row.max}</Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>

          <div>
            <h3 className="mb-2 text-sm font-semibold">{t("groupPositionTitle")}</h3>
            <p className="mb-3 text-xs text-muted-foreground">{t("groupPositionDesc")}</p>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("prediction")}</TableHead>
                    <TableHead className="text-center">{t("pointsPerTeam")}</TableHead>
                    <TableHead className="text-center">{t("teamsCount")}</TableHead>
                    <TableHead className="text-center">{t("maxPoints")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  <TableRow>
                    <TableCell className="font-medium">{t("groupPositionRow")}</TableCell>
                    <TableCell className="text-center">1</TableCell>
                    <TableCell className="text-center">48</TableCell>
                    <TableCell className="text-center">
                      <Badge variant="secondary">48</Badge>
                    </TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </div>
          </div>

          <div>
            <h3 className="mb-2 text-sm font-semibold">{t("tournamentAwardsTitle")}</h3>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("prediction")}</TableHead>
                    <TableHead className="text-center">{t("points")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {([
                    { label: t("champion"), pts: 15 },
                    { label: t("runnerUp"), pts: 7 },
                    { label: t("thirdPlace"), pts: 3 },
                    { label: t("goldenBoot"), pts: 5 },
                    { label: t("goldenBall"), pts: 5 },
                  ]).map((row) => (
                    <TableRow key={row.label}>
                      <TableCell className="font-medium">{row.label}</TableCell>
                      <TableCell className="text-center">
                        <Badge variant="secondary">{row.pts}</Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>

          <div className="rounded-lg border bg-muted/30 p-4">
            <p className="text-sm font-semibold">{t("maxTotalTitle")}</p>
            <p className="text-xs text-muted-foreground">{t("maxTotalBreakdown")}</p>
          </div>

          <p className="text-xs text-muted-foreground">⚖️ {t("tiebreakers")}</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">💡 {t("examplesTitle")}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-sm">
          <div>
            <p className="font-medium">{t("example1Title")}</p>
            <p className="text-muted-foreground">{t("example1Detail")}</p>
          </div>
          <div>
            <p className="font-medium">{t("example2Title")}</p>
            <p className="text-muted-foreground">{t("example2Detail")}</p>
          </div>
          <div>
            <p className="font-medium">{t("example3Title")}</p>
            <p className="text-muted-foreground">{t("example3Detail")}</p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">🏅 {t("leaguesTitle")}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm text-muted-foreground">
          <p>{t("leaguesP1")}</p>
          <p>{t("leaguesP2")}</p>
        </CardContent>
      </Card>
    </div>
  );
}
