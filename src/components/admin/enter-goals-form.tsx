"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { Trash2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { NativeSelect } from "@/components/ui/native-select";
import { enterGoalAction, deleteGoalAction, getGoalsForMatchAction } from "@/app/[locale]/poll/admin/actions";
import { getTeamFlag } from "@/lib/team-display";

type GoalType = "NORMAL" | "OWN_GOAL" | "PENALTY" | "PENALTY_SHOOTOUT";

interface MatchOption {
  id: string; matchNumber: number; stage: string;
  homeTeamCode: string | null; awayTeamCode: string | null;
  homeTeamLabel: string | null; awayTeamLabel: string | null;
  homeScore: number | null; awayScore: number | null;
}

interface PlayerOption {
  id: string; name: string; number: number; teamId: string; teamCode: string; teamLabel: string;
}

interface GoalEntry {
  id: string; minute: number; type: GoalType;
  player: { name: string; number: number; team: { code: string } };
}

interface EnterGoalsFormProps {
  matches: MatchOption[];
  players: PlayerOption[];
}

export function EnterGoalsForm({ matches, players }: EnterGoalsFormProps) {
  const [selectedMatchId, setSelectedMatchId] = useState("");
  const [selectedPlayerId, setSelectedPlayerId] = useState("");
  const [minute, setMinute] = useState("");
  const [goalType, setGoalType] = useState<GoalType>("NORMAL");
  const [goals, setGoals] = useState<GoalEntry[]>([]);
  const [isPending, startTransition] = useTransition();
  const t = useTranslations("admin");
  const tc = useTranslations("common");
  const tg = useTranslations("goals");
  const te = useTranslations("errors");

  const completedMatches = matches.filter((m) => m.homeScore !== null && m.awayScore !== null);
  const selectedMatch = completedMatches.find((m) => m.id === selectedMatchId);
  const eligiblePlayers = selectedMatch
    ? players.filter((p) => p.teamCode === selectedMatch.homeTeamCode || p.teamCode === selectedMatch.awayTeamCode)
    : [];

  function handleMatchChange(matchId: string) {
    setSelectedMatchId(matchId);
    setSelectedPlayerId("");
    setGoals([]);
    if (matchId) {
      startTransition(async () => {
        const matchGoals = await getGoalsForMatchAction(matchId);
        setGoals(matchGoals as GoalEntry[]);
      });
    }
  }

  function handleAddGoal() {
    if (!selectedMatchId || !selectedPlayerId || !minute) {
      toast.error(t("fillAllFields"));
      return;
    }
    const minuteNum = parseInt(minute, 10);
    if (isNaN(minuteNum) || minuteNum < 1 || minuteNum > 150) {
      toast.error(t("minuteRange"));
      return;
    }
    startTransition(async () => {
      const result = await enterGoalAction({ matchId: selectedMatchId, playerId: selectedPlayerId, minute: minuteNum, type: goalType });
      if (result.error) { toast.error(te(result.error)); }
      else {
        toast.success(t("goalAdded"));
        setMinute(""); setSelectedPlayerId(""); setGoalType("NORMAL");
        const updatedGoals = await getGoalsForMatchAction(selectedMatchId);
        setGoals(updatedGoals as GoalEntry[]);
      }
    });
  }

  function handleDeleteGoal(goalId: string) {
    startTransition(async () => {
      const result = await deleteGoalAction({ goalId });
      if (result.error) { toast.error(te(result.error)); }
      else {
        toast.success(t("goalRemoved"));
        const updatedGoals = await getGoalsForMatchAction(selectedMatchId);
        setGoals(updatedGoals as GoalEntry[]);
      }
    });
  }

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Label htmlFor="match-select">{t("match")}</Label>
        <NativeSelect id="match-select" value={selectedMatchId} onChange={(e) => handleMatchChange(e.target.value)}>
          <option value="">{t("selectCompletedMatch")}</option>
          {completedMatches.map((m) => (
            <option key={m.id} value={m.id}>
              #{m.matchNumber} — {m.homeTeamLabel ?? tc("tbd")} {m.homeScore}–{m.awayScore} {m.awayTeamLabel ?? tc("tbd")} ({m.stage})
            </option>
          ))}
        </NativeSelect>
      </div>

      {selectedMatchId && (
        <>
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm">{t("addGoal")}</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <div className="space-y-2">
                <Label htmlFor="player-select">{t("player")}</Label>
                <NativeSelect id="player-select" value={selectedPlayerId} onChange={(e) => setSelectedPlayerId(e.target.value)}>
                  <option value="">{t("selectPlayer")}</option>
                  {eligiblePlayers.map((p) => (<option key={p.id} value={p.id}>{p.teamLabel} — #{p.number} {p.name}</option>))}
                </NativeSelect>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label htmlFor="minute-input">{t("minute")}</Label>
                  <Input id="minute-input" type="number" min={1} max={150} value={minute} onChange={(e) => setMinute(e.target.value)} placeholder={t("minutePlaceholder")} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="type-select">{t("type")}</Label>
                  <NativeSelect id="type-select" value={goalType} onChange={(e) => setGoalType(e.target.value as GoalType)}>
                    {(["NORMAL", "OWN_GOAL", "PENALTY", "PENALTY_SHOOTOUT"] as GoalType[]).map((value) => (
                      <option key={value} value={value}>{tg(value)}</option>
                    ))}
                  </NativeSelect>
                </div>
              </div>
              <Button onClick={handleAddGoal} disabled={isPending || !selectedPlayerId || !minute} className="w-full">
                {isPending ? <Loader2 className="mr-2 size-4 animate-spin" /> : null}
                {t("addGoalButton")}
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm">{t("goalsCount", { count: goals.length })}</CardTitle></CardHeader>
            <CardContent>
              {goals.length === 0 ? (
                <p className="text-sm text-muted-foreground">{t("noGoalsRecorded")}</p>
              ) : (
                <div className="space-y-2">
                  {goals.map((goal) => (
                    <div key={goal.id} className="flex items-center justify-between rounded-md border px-3 py-2 text-sm">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-muted-foreground">{goal.minute}&apos;</span>
                        <span className="font-medium">{getTeamFlag(goal.player.team.code)} #{goal.player.number} {goal.player.name}</span>
                        <Badge variant="secondary">{tg(goal.type as GoalType)}</Badge>
                      </div>
                      <Button variant="ghost" size="icon-xs" onClick={() => handleDeleteGoal(goal.id)} disabled={isPending}>
                        <Trash2 className="size-3.5 text-destructive" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
