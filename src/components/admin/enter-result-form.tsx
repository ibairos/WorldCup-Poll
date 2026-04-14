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
import { enterMatchResultAction } from "@/app/[locale]/poll/admin/actions";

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

interface EnterResultFormProps {
  matches: MatchOption[];
}

export function EnterResultForm({ matches }: EnterResultFormProps) {
  const router = useRouter();
  const [selectedMatchId, setSelectedMatchId] = useState("");
  const [homeScore, setHomeScore] = useState(0);
  const [awayScore, setAwayScore] = useState(0);
  const [homePenalty, setHomePenalty] = useState<number | undefined>(undefined);
  const [awayPenalty, setAwayPenalty] = useState<number | undefined>(undefined);
  const [advancingTeamId, setAdvancingTeamId] = useState<string | undefined>(undefined);
  const [isPending, startTransition] = useTransition();
  const t = useTranslations("admin");
  const te = useTranslations("errors");

  const selectedMatch = matches.find((m) => m.id === selectedMatchId);
  const isKnockout = selectedMatch && selectedMatch.stage !== "GROUP";
  const isKnockoutDraw = isKnockout && homeScore === awayScore;

  function handleSubmit() {
    if (!selectedMatchId) return;
    startTransition(async () => {
      const result = await enterMatchResultAction({
        matchId: selectedMatchId,
        homeScore,
        awayScore,
        homePenaltyScore: isKnockout ? homePenalty : undefined,
        awayPenaltyScore: isKnockout ? awayPenalty : undefined,
        advancingTeamId: isKnockoutDraw ? advancingTeamId : undefined,
      });
      if (result.error) {
        toast.error(te(result.error));
      } else {
        toast.success(t("resultSaved"));
        setSelectedMatchId("");
        setHomeScore(0);
        setAwayScore(0);
        setHomePenalty(undefined);
        setAwayPenalty(undefined);
        setAdvancingTeamId(undefined);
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
          onChange={(e) => {
            setSelectedMatchId(e.target.value);
            const match = matches.find((m) => m.id === e.target.value);
            if (match?.homeScore !== null && match?.homeScore !== undefined) setHomeScore(match.homeScore);
            else setHomeScore(0);
            if (match?.awayScore !== null && match?.awayScore !== undefined) setAwayScore(match.awayScore);
            else setAwayScore(0);
          }}
        >
          <option value="">{t("chooseMatch")}</option>
          <optgroup label={t("needsResult")}>
            {matches.filter((m) => !m.hasResult).map((m) => {
              const date = new Date(m.datetime).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Europe/Madrid" });
              return (
                <option key={m.id} value={m.id} disabled={!m.hasTeams}>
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
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>{t("score", { team: selectedMatch.homeLabel })}</Label>
              <Input type="number" min={0} value={homeScore} onChange={(e) => setHomeScore(Math.max(0, parseInt(e.target.value) || 0))} />
            </div>
            <div className="space-y-1.5">
              <Label>{t("score", { team: selectedMatch.awayLabel })}</Label>
              <Input type="number" min={0} value={awayScore} onChange={(e) => setAwayScore(Math.max(0, parseInt(e.target.value) || 0))} />
            </div>
          </div>
          {isKnockout && (
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>{t("penaltyScore")}</Label>
                <Input type="number" min={0} value={homePenalty ?? ""} placeholder="—" onChange={(e) => setHomePenalty(e.target.value ? parseInt(e.target.value) || 0 : undefined)} />
              </div>
              <div className="space-y-1.5">
                <Label>{t("penaltyScore")}</Label>
                <Input type="number" min={0} value={awayPenalty ?? ""} placeholder="—" onChange={(e) => setAwayPenalty(e.target.value ? parseInt(e.target.value) || 0 : undefined)} />
              </div>
            </div>
          )}
          {isKnockoutDraw && selectedMatch.homeTeamId && selectedMatch.awayTeamId && (
            <div className="space-y-1.5">
              <Label>{t("whoAdvanced")}</Label>
              <div className="flex gap-2">
                <Button type="button" size="sm" variant={advancingTeamId === selectedMatch.homeTeamId ? "default" : "outline"}
                  onClick={() => setAdvancingTeamId(selectedMatch.homeTeamId!)} className="flex-1">
                  {selectedMatch.homeLabel}
                </Button>
                <Button type="button" size="sm" variant={advancingTeamId === selectedMatch.awayTeamId ? "default" : "outline"}
                  onClick={() => setAdvancingTeamId(selectedMatch.awayTeamId!)} className="flex-1">
                  {selectedMatch.awayLabel}
                </Button>
              </div>
            </div>
          )}
          <Button onClick={handleSubmit} disabled={isPending || (isKnockoutDraw && !advancingTeamId)}>
            {isPending ? (<><Loader2 className="mr-2 size-4 animate-spin" />{t("saving")}</>) : t("saveResult")}
          </Button>
        </>
      )}
    </div>
  );
}
