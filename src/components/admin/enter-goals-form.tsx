"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Trash2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { enterGoalAction, deleteGoalAction, getGoalsForMatchAction } from "@/app/poll/admin/actions";

type GoalType = "NORMAL" | "OWN_GOAL" | "PENALTY" | "PENALTY_SHOOTOUT";

interface MatchOption {
  id: string;
  matchNumber: number;
  stage: string;
  homeTeamCode: string | null;
  awayTeamCode: string | null;
  homeScore: number | null;
  awayScore: number | null;
}

interface PlayerOption {
  id: string;
  name: string;
  number: number;
  teamId: string;
  teamCode: string;
}

interface GoalEntry {
  id: string;
  minute: number;
  type: GoalType;
  player: { name: string; number: number; team: { code: string } };
}

interface EnterGoalsFormProps {
  matches: MatchOption[];
  players: PlayerOption[];
}

const GOAL_TYPE_LABELS: Record<GoalType, string> = {
  NORMAL: "Goal",
  OWN_GOAL: "Own Goal",
  PENALTY: "Penalty",
  PENALTY_SHOOTOUT: "Pen (Shootout)",
};

export function EnterGoalsForm({ matches, players }: EnterGoalsFormProps) {
  const [selectedMatchId, setSelectedMatchId] = useState("");
  const [selectedPlayerId, setSelectedPlayerId] = useState("");
  const [minute, setMinute] = useState("");
  const [goalType, setGoalType] = useState<GoalType>("NORMAL");
  const [goals, setGoals] = useState<GoalEntry[]>([]);
  const [isPending, startTransition] = useTransition();

  const completedMatches = matches.filter(
    (m) => m.homeScore !== null && m.awayScore !== null
  );

  const selectedMatch = completedMatches.find((m) => m.id === selectedMatchId);

  const eligiblePlayers = selectedMatch
    ? players.filter((p) => {
        const homeTeam = completedMatches.find((m) => m.id === selectedMatchId);
        if (!homeTeam) return false;
        const matchTeamCodes = [homeTeam.homeTeamCode, homeTeam.awayTeamCode].filter(Boolean);
        return matchTeamCodes.includes(p.teamCode);
      })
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
      toast.error("Please fill all fields.");
      return;
    }

    const minuteNum = parseInt(minute, 10);
    if (isNaN(minuteNum) || minuteNum < 1 || minuteNum > 150) {
      toast.error("Minute must be between 1 and 150.");
      return;
    }

    startTransition(async () => {
      const result = await enterGoalAction({
        matchId: selectedMatchId,
        playerId: selectedPlayerId,
        minute: minuteNum,
        type: goalType,
      });

      if (result.error) {
        toast.error(result.error);
      } else {
        toast.success("Goal added.");
        setMinute("");
        setSelectedPlayerId("");
        setGoalType("NORMAL");
        const updatedGoals = await getGoalsForMatchAction(selectedMatchId);
        setGoals(updatedGoals as GoalEntry[]);
      }
    });
  }

  function handleDeleteGoal(goalId: string) {
    startTransition(async () => {
      const result = await deleteGoalAction({ goalId });
      if (result.error) {
        toast.error(result.error);
      } else {
        toast.success("Goal removed.");
        const updatedGoals = await getGoalsForMatchAction(selectedMatchId);
        setGoals(updatedGoals as GoalEntry[]);
      }
    });
  }

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Label htmlFor="match-select">Match</Label>
        <select
          id="match-select"
          value={selectedMatchId}
          onChange={(e) => handleMatchChange(e.target.value)}
          className="flex h-9 w-full rounded-lg border border-input bg-transparent px-3 py-1 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <option value="">Select a completed match…</option>
          {completedMatches.map((m) => (
            <option key={m.id} value={m.id}>
              #{m.matchNumber} — {m.homeTeamCode ?? "TBD"} {m.homeScore}–{m.awayScore} {m.awayTeamCode ?? "TBD"} ({m.stage})
            </option>
          ))}
        </select>
      </div>

      {selectedMatchId && (
        <>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Add Goal</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="space-y-2">
                <Label htmlFor="player-select">Player</Label>
                <select
                  id="player-select"
                  value={selectedPlayerId}
                  onChange={(e) => setSelectedPlayerId(e.target.value)}
                  className="flex h-9 w-full rounded-lg border border-input bg-transparent px-3 py-1 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  <option value="">Select player…</option>
                  {eligiblePlayers.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.teamCode} — #{p.number} {p.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label htmlFor="minute-input">Minute</Label>
                  <Input
                    id="minute-input"
                    type="number"
                    min={1}
                    max={150}
                    value={minute}
                    onChange={(e) => setMinute(e.target.value)}
                    placeholder="e.g. 45"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="type-select">Type</Label>
                  <select
                    id="type-select"
                    value={goalType}
                    onChange={(e) => setGoalType(e.target.value as GoalType)}
                    className="flex h-8 w-full rounded-lg border border-input bg-transparent px-3 py-1 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                  >
                    {(Object.entries(GOAL_TYPE_LABELS) as [GoalType, string][]).map(
                      ([value, label]) => (
                        <option key={value} value={value}>
                          {label}
                        </option>
                      )
                    )}
                  </select>
                </div>
              </div>

              <Button
                onClick={handleAddGoal}
                disabled={isPending || !selectedPlayerId || !minute}
                className="w-full"
              >
                {isPending ? <Loader2 className="mr-2 size-4 animate-spin" /> : null}
                Add Goal
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">
                Goals ({goals.length})
              </CardTitle>
            </CardHeader>
            <CardContent>
              {goals.length === 0 ? (
                <p className="text-sm text-muted-foreground">No goals recorded for this match.</p>
              ) : (
                <div className="space-y-2">
                  {goals.map((goal) => (
                    <div
                      key={goal.id}
                      className="flex items-center justify-between rounded-md border px-3 py-2 text-sm"
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-muted-foreground">
                          {goal.minute}&apos;
                        </span>
                        <span className="font-medium">
                          {goal.player.team.code} #{goal.player.number} {goal.player.name}
                        </span>
                        <Badge variant="secondary">
                          {GOAL_TYPE_LABELS[goal.type as GoalType]}
                        </Badge>
                      </div>
                      <Button
                        variant="ghost"
                        size="icon-xs"
                        onClick={() => handleDeleteGoal(goal.id)}
                        disabled={isPending}
                      >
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
