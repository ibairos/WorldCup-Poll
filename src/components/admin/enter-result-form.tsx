"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { enterMatchResultAction, assignKnockoutTeamAction } from "@/app/[locale]/poll/admin/actions";

interface MatchOption {
  id: string;
  matchNumber: number;
  stage: string;
  group: string | null;
  datetime: string;
  homeLabel: string;
  awayLabel: string;
  homeScore: number | null;
  awayScore: number | null;
  homeTeamId: string | null;
  awayTeamId: string | null;
  hasTeams: boolean;
  hasResult: boolean;
}

interface TeamOption {
  id: string;
  label: string;
  code: string;
}

interface EnterResultFormProps {
  matches: MatchOption[];
  teams: TeamOption[];
}

export function EnterResultForm({ matches, teams }: EnterResultFormProps) {
  const router = useRouter();
  const [selectedMatchId, setSelectedMatchId] = useState("");
  const [homeScore, setHomeScore] = useState<number | "">(0);
  const [awayScore, setAwayScore] = useState<number | "">(0);
  const [homePenalty, setHomePenalty] = useState<number | "">("");
  const [awayPenalty, setAwayPenalty] = useState<number | "">("");
  const [advancingTeamId, setAdvancingTeamId] = useState<string | undefined>(undefined);
  const [assignHomeTeamId, setAssignHomeTeamId] = useState("");
  const [assignAwayTeamId, setAssignAwayTeamId] = useState("");
  const [isPending, startTransition] = useTransition();
  const t = useTranslations("admin");
  const te = useTranslations("errors");

  const selectedMatch = matches.find((m) => m.id === selectedMatchId);
  const isKnockout = selectedMatch && selectedMatch.stage !== "GROUP";
  const needsTeamAssignment = isKnockout && !selectedMatch.hasTeams;
  const effectiveHomeTeamId = needsTeamAssignment ? assignHomeTeamId : selectedMatch?.homeTeamId;
  const effectiveAwayTeamId = needsTeamAssignment ? assignAwayTeamId : selectedMatch?.awayTeamId;
  const homeScoreValue = homeScore === "" ? 0 : homeScore;
  const awayScoreValue = awayScore === "" ? 0 : awayScore;
  const homePenaltyValue = homePenalty === "" ? undefined : homePenalty;
  const awayPenaltyValue = awayPenalty === "" ? undefined : awayPenalty;
  const isKnockoutDraw = isKnockout && homeScoreValue === awayScoreValue;

  const effectiveHomeLabel = needsTeamAssignment
    ? (teams.find((t) => t.id === assignHomeTeamId)?.label ?? selectedMatch?.homeLabel ?? "")
    : (selectedMatch?.homeLabel ?? "");
  const effectiveAwayLabel = needsTeamAssignment
    ? (teams.find((t) => t.id === assignAwayTeamId)?.label ?? selectedMatch?.awayLabel ?? "")
    : (selectedMatch?.awayLabel ?? "");

  const canSubmit =
    !!selectedMatchId &&
    (!needsTeamAssignment || (!!assignHomeTeamId && !!assignAwayTeamId && assignHomeTeamId !== assignAwayTeamId)) &&
    (!isKnockoutDraw || !!advancingTeamId);

  function handleMatchSelect(matchId: string) {
    setSelectedMatchId(matchId);
    setAssignHomeTeamId("");
    setAssignAwayTeamId("");
    setAdvancingTeamId(undefined);
    const match = matches.find((m) => m.id === matchId);
    if (match?.homeScore !== null && match?.homeScore !== undefined) setHomeScore(match.homeScore);
    else setHomeScore(0);
    if (match?.awayScore !== null && match?.awayScore !== undefined) setAwayScore(match.awayScore);
    else setAwayScore(0);
    setHomePenalty("");
    setAwayPenalty("");
  }

  function handleScoreChange(value: string, setter: (v: number | "") => void) {
    if (value === "") {
      setter("");
      return;
    }
    const parsed = parseInt(value, 10);
    if (Number.isNaN(parsed)) return;
    setter(Math.max(0, parsed));
  }

  function handleScoreFocus(setter: (v: number | "") => void) {
    setter("");
  }

  function handleScoreBlur(value: number | "", setter: (v: number | "") => void, fallback: number | "") {
    if (value === "") setter(fallback);
  }

  function handleSubmit() {
    if (!selectedMatchId || !canSubmit) return;
    startTransition(async () => {
      if (needsTeamAssignment) {
        const assignResult = await assignKnockoutTeamAction({
          matchId: selectedMatchId,
          homeTeamId: assignHomeTeamId,
          awayTeamId: assignAwayTeamId,
        });
        if (assignResult.error) {
          toast.error(te(assignResult.error));
          return;
        }
      }

      const result = await enterMatchResultAction({
        matchId: selectedMatchId,
        homeScore: homeScoreValue,
        awayScore: awayScoreValue,
        homePenaltyScore: isKnockout ? homePenaltyValue : undefined,
        awayPenaltyScore: isKnockout ? awayPenaltyValue : undefined,
        advancingTeamId: isKnockoutDraw ? advancingTeamId : undefined,
      });
      if (result.error) {
        toast.error(te(result.error));
      } else {
        toast.success(t("resultSaved"));
        setSelectedMatchId("");
        setHomeScore(0);
        setAwayScore(0);
        setHomePenalty("");
        setAwayPenalty("");
        setAdvancingTeamId(undefined);
        setAssignHomeTeamId("");
        setAssignAwayTeamId("");
        router.refresh();
      }
    });
  }

  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="matchSelect">{t("selectMatch")}</Label>
        <NativeSelect
          id="matchSelect"
          value={selectedMatchId}
          onChange={(e) => handleMatchSelect(e.target.value)}
        >
          <option value="">{t("chooseMatch")}</option>
          <optgroup label={t("needsResult")}>
            {matches.filter((m) => !m.hasResult).map((m) => {
              const date = new Date(m.datetime).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Europe/Madrid" });
              return (
                <option key={m.id} value={m.id}>
                  {date} · #{m.matchNumber} ({m.stage}{m.group ? ` ${m.group}` : ""}) — {m.homeLabel} vs {m.awayLabel}
                  {!m.hasTeams ? ` ${t("teamsNotAssigned")}` : ""}
                </option>
              );
            })}
          </optgroup>
          <optgroup label={t("completed")}>
            {matches.filter((m) => m.hasResult).map((m) => {
              const date = new Date(m.datetime).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Europe/Madrid" });
              return (
                <option key={m.id} value={m.id}>
                  {date} · #{m.matchNumber} ({m.stage}{m.group ? ` ${m.group}` : ""}) — {m.homeLabel} {m.homeScore}-{m.awayScore} {m.awayLabel}
                </option>
              );
            })}
          </optgroup>
        </NativeSelect>
      </div>

      {selectedMatch && (
        <>
          {needsTeamAssignment && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 dark:border-amber-900 dark:bg-amber-950/30">
              <p className="mb-3 text-sm font-medium text-amber-700 dark:text-amber-400">
                {t("assignTeamsFirst")}
              </p>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label>{t("assignHomeTeam")}</Label>
                  <NativeSelect value={assignHomeTeamId} onChange={(e) => setAssignHomeTeamId(e.target.value)}>
                    <option value="">{t("chooseTeam")}</option>
                    {teams.map((team) => (
                      <option key={team.id} value={team.id} disabled={team.id === assignAwayTeamId}>
                        {team.label}
                      </option>
                    ))}
                  </NativeSelect>
                  <p className="text-xs text-muted-foreground">{selectedMatch.homeLabel}</p>
                </div>
                <div className="space-y-1.5">
                  <Label>{t("assignAwayTeam")}</Label>
                  <NativeSelect value={assignAwayTeamId} onChange={(e) => setAssignAwayTeamId(e.target.value)}>
                    <option value="">{t("chooseTeam")}</option>
                    {teams.map((team) => (
                      <option key={team.id} value={team.id} disabled={team.id === assignHomeTeamId}>
                        {team.label}
                      </option>
                    ))}
                  </NativeSelect>
                  <p className="text-xs text-muted-foreground">{selectedMatch.awayLabel}</p>
                </div>
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>{t("score", { team: needsTeamAssignment ? effectiveHomeLabel || selectedMatch.homeLabel : selectedMatch.homeLabel })}</Label>
              <Input
                type="number"
                min={0}
                inputMode="numeric"
                value={homeScore}
                placeholder="0"
                onChange={(e) => handleScoreChange(e.target.value, setHomeScore)}
                onFocus={() => handleScoreFocus(setHomeScore)}
                onBlur={() => handleScoreBlur(homeScore, setHomeScore, 0)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>{t("score", { team: needsTeamAssignment ? effectiveAwayLabel || selectedMatch.awayLabel : selectedMatch.awayLabel })}</Label>
              <Input
                type="number"
                min={0}
                inputMode="numeric"
                value={awayScore}
                placeholder="0"
                onChange={(e) => handleScoreChange(e.target.value, setAwayScore)}
                onFocus={() => handleScoreFocus(setAwayScore)}
                onBlur={() => handleScoreBlur(awayScore, setAwayScore, 0)}
              />
            </div>
          </div>
          {isKnockout && (
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>{t("penaltyScore")}</Label>
                <Input
                  type="number"
                  min={0}
                  inputMode="numeric"
                  value={homePenalty}
                  placeholder="—"
                  onChange={(e) => handleScoreChange(e.target.value, setHomePenalty)}
                  onFocus={() => handleScoreFocus(setHomePenalty)}
                  onBlur={() => handleScoreBlur(homePenalty, setHomePenalty, "")}
                />
              </div>
              <div className="space-y-1.5">
                <Label>{t("penaltyScore")}</Label>
                <Input
                  type="number"
                  min={0}
                  inputMode="numeric"
                  value={awayPenalty}
                  placeholder="—"
                  onChange={(e) => handleScoreChange(e.target.value, setAwayPenalty)}
                  onFocus={() => handleScoreFocus(setAwayPenalty)}
                  onBlur={() => handleScoreBlur(awayPenalty, setAwayPenalty, "")}
                />
              </div>
            </div>
          )}
          {isKnockoutDraw && effectiveHomeTeamId && effectiveAwayTeamId && (
            <div className="space-y-1.5">
              <Label>{t("whoAdvanced")}</Label>
              <div className="flex gap-2">
                <Button type="button" size="sm" variant={advancingTeamId === effectiveHomeTeamId ? "default" : "outline"}
                  onClick={() => setAdvancingTeamId(effectiveHomeTeamId!)} className="flex-1">
                  {effectiveHomeLabel || selectedMatch.homeLabel}
                </Button>
                <Button type="button" size="sm" variant={advancingTeamId === effectiveAwayTeamId ? "default" : "outline"}
                  onClick={() => setAdvancingTeamId(effectiveAwayTeamId!)} className="flex-1">
                  {effectiveAwayLabel || selectedMatch.awayLabel}
                </Button>
              </div>
            </div>
          )}
          <Button onClick={handleSubmit} disabled={isPending || !canSubmit}>
            {isPending ? (<><Loader2 className="mr-2 size-4 animate-spin" />{t("saving")}</>) : t("saveResult")}
          </Button>
        </>
      )}
    </div>
  );
}
