"use client";

import { useState, useCallback, useMemo, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ChevronLeft, ChevronRight, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Label } from "@/components/ui/label";
import { submitFullCupPredictionAction } from "@/app/poll/predictions/actions";
import { computeGroupStandingsFromScores, deriveR32Teams, getMatchWinner, GROUPS } from "@/lib/prediction-utils";
import type { MatchScore } from "@/lib/prediction-utils";
import { MatchScoreInput } from "./match-score-input";
import type { MatchData, TeamData, PlayerData, WizardState, MatchScoreEntry } from "./types";
import { TOTAL_STEPS, getStepLabel } from "./types";

function resolveKnockoutTeam(
  match: MatchData,
  side: "home" | "away",
  allMatches: MatchData[],
  matchScores: Record<string, MatchScoreEntry>
): string | null {
  if (match.stage === "ROUND_OF_32") {
    return side === "home" ? match.homeTeamId : match.awayTeamId;
  }

  const placeholder = side === "home" ? match.placeholderHome : match.placeholderAway;
  if (!placeholder) return null;

  const winnerMatch = /^Winner Match (\d+)$/i.exec(placeholder);
  if (winnerMatch) {
    const matchNum = parseInt(winnerMatch[1]);
    const sourceMatch = allMatches.find((m) => m.matchNumber === matchNum);
    if (sourceMatch) {
      const sourceHome = resolveKnockoutTeam(sourceMatch, "home", allMatches, matchScores);
      const sourceAway = resolveKnockoutTeam(sourceMatch, "away", allMatches, matchScores);
      if (sourceHome && sourceAway && matchScores[sourceMatch.id]) {
        const { homeScore, awayScore } = matchScores[sourceMatch.id];
        return getMatchWinner(sourceHome, sourceAway, homeScore, awayScore);
      }
    }
  }

  const loserMatch = /^Loser Match (\d+)$/i.exec(placeholder);
  if (loserMatch) {
    const matchNum = parseInt(loserMatch[1]);
    const sourceMatch = allMatches.find((m) => m.matchNumber === matchNum);
    if (sourceMatch) {
      const sourceHome = resolveKnockoutTeam(sourceMatch, "home", allMatches, matchScores);
      const sourceAway = resolveKnockoutTeam(sourceMatch, "away", allMatches, matchScores);
      if (sourceHome && sourceAway && matchScores[sourceMatch.id]) {
        const { homeScore, awayScore } = matchScores[sourceMatch.id];
        const winner = getMatchWinner(sourceHome, sourceAway, homeScore, awayScore);
        return winner === sourceHome ? sourceAway : sourceHome;
      }
    }
  }

  return null;
}

interface PredictionWizardProps {
  leagueId: string;
  competitionId: string;
  matches: MatchData[];
  teams: TeamData[];
  players: PlayerData[];
}

const STORAGE_KEY_PREFIX = "wc2026_wizard_";

function loadState(leagueId: string): WizardState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(`${STORAGE_KEY_PREFIX}${leagueId}`);
    if (raw) return JSON.parse(raw);
  } catch {}
  return null;
}

function saveState(leagueId: string, state: WizardState) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(`${STORAGE_KEY_PREFIX}${leagueId}`, JSON.stringify(state));
  } catch {}
}

function clearState(leagueId: string) {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(`${STORAGE_KEY_PREFIX}${leagueId}`);
  } catch {}
}

function getInitialState(leagueId: string, matches: MatchData[]): WizardState {
  const saved = loadState(leagueId);
  if (saved) return saved;

  const matchScores: Record<string, MatchScoreEntry> = {};
  for (const m of matches) {
    matchScores[m.id] = { homeScore: 0, awayScore: 0 };
  }

  return {
    currentStep: 1,
    matchScores,
    goldenBootPlayerId: "",
    goldenBallPlayerId: "",
  };
}

export function PredictionWizard({
  leagueId,
  competitionId,
  matches,
  teams,
  players,
}: PredictionWizardProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [state, setState] = useState<WizardState>(() => getInitialState(leagueId, matches));

  const teamMap = useMemo(() => {
    const map = new Map<string, TeamData>();
    for (const t of teams) map.set(t.id, t);
    return map;
  }, [teams]);

  const groupMatches = useMemo(
    () => matches.filter((m) => m.stage === "GROUP"),
    [matches]
  );

  const knockoutMatches = useMemo(
    () => matches.filter((m) => m.stage !== "GROUP"),
    [matches]
  );

  const groupStandings = useMemo(() => {
    const scores: MatchScore[] = groupMatches
      .filter((m) => m.homeTeamId && m.awayTeamId && state.matchScores[m.id])
      .map((m) => ({
        matchId: m.id,
        homeTeamId: m.homeTeamId!,
        awayTeamId: m.awayTeamId!,
        homeScore: state.matchScores[m.id].homeScore,
        awayScore: state.matchScores[m.id].awayScore,
        group: m.group!,
      }));
    return computeGroupStandingsFromScores(scores);
  }, [groupMatches, state.matchScores]);

  const r32TeamIds = useMemo(
    () => deriveR32Teams(groupStandings),
    [groupStandings]
  );

  const getKnockoutTeamForMatch = useCallback(
    (match: MatchData, side: "home" | "away"): string | null => {
      return resolveKnockoutTeam(match, side, matches, state.matchScores);
    },
    [matches, state.matchScores]
  );

  const updateMatchScore = useCallback(
    (matchId: string, homeScore: number, awayScore: number) => {
      setState((prev) => {
        const next = {
          ...prev,
          matchScores: {
            ...prev.matchScores,
            [matchId]: { homeScore, awayScore },
          },
        };
        saveState(leagueId, next);
        return next;
      });
    },
    [leagueId]
  );

  const goToStep = useCallback(
    (step: number) => {
      setState((prev) => {
        const next = { ...prev, currentStep: Math.max(1, Math.min(TOTAL_STEPS, step)) };
        saveState(leagueId, next);
        return next;
      });
    },
    [leagueId]
  );

  const setPlayerPick = useCallback(
    (field: "goldenBootPlayerId" | "goldenBallPlayerId", value: string) => {
      setState((prev) => {
        const next = { ...prev, [field]: value };
        saveState(leagueId, next);
        return next;
      });
    },
    [leagueId]
  );

  const handleSubmit = useCallback(() => {
    startTransition(async () => {
      const matchPredictions = Object.entries(state.matchScores).map(
        ([matchId, score]) => ({
          matchId,
          predictedHomeScore: score.homeScore,
          predictedAwayScore: score.awayScore,
        })
      );

      const groupPositionPredictions = Array.from(GROUPS).map((group) => {
        const standings = groupStandings.get(group) ?? [];
        return {
          group,
          firstPlaceTeamId: standings[0]?.teamId ?? "",
          secondPlaceTeamId: standings[1]?.teamId ?? "",
          thirdPlaceTeamId: standings[2]?.teamId ?? "",
          fourthPlaceTeamId: standings[3]?.teamId ?? "",
        };
      });

      const advancementPredictions: { stage: string; teamId: string }[] = [];

      for (const teamId of r32TeamIds) {
        advancementPredictions.push({ stage: "ROUND_OF_32", teamId });
      }

      const stageMap: Record<string, string> = {
        ROUND_OF_16: "ROUND_OF_16",
        QUARTER_FINAL: "QUARTER_FINAL",
        SEMI_FINAL: "SEMI_FINAL",
        FINAL: "FINAL",
      };

      for (const km of knockoutMatches) {
        if (km.stage === "ROUND_OF_32" || km.stage === "THIRD_PLACE") continue;
        const homeTeam = getKnockoutTeamForMatch(km, "home");
        const awayTeam = getKnockoutTeamForMatch(km, "away");
        if (homeTeam && awayTeam && state.matchScores[km.id] && stageMap[km.stage]) {
          const winner = getMatchWinner(
            homeTeam,
            awayTeam,
            state.matchScores[km.id].homeScore,
            state.matchScores[km.id].awayScore
          );
          advancementPredictions.push({ stage: stageMap[km.stage], teamId: winner });
        }
      }

      const finalMatch = matches.find((m) => m.stage === "FINAL");
      let championTeamId = "";
      if (finalMatch) {
        const fHome = getKnockoutTeamForMatch(finalMatch, "home");
        const fAway = getKnockoutTeamForMatch(finalMatch, "away");
        if (fHome && fAway && state.matchScores[finalMatch.id]) {
          championTeamId = getMatchWinner(
            fHome,
            fAway,
            state.matchScores[finalMatch.id].homeScore,
            state.matchScores[finalMatch.id].awayScore
          );
        }
      }

      const tournamentPredictions: { type: string; teamId?: string; playerId?: string }[] = [];
      if (championTeamId) {
        tournamentPredictions.push({ type: "CHAMPION", teamId: championTeamId });
      }
      if (state.goldenBootPlayerId) {
        tournamentPredictions.push({ type: "GOLDEN_BOOT", playerId: state.goldenBootPlayerId });
      }
      if (state.goldenBallPlayerId) {
        tournamentPredictions.push({ type: "GOLDEN_BALL", playerId: state.goldenBallPlayerId });
      }

      const result = await submitFullCupPredictionAction({
        leagueId,
        competitionId,
        matchPredictions,
        groupPositionPredictions,
        advancementPredictions,
        tournamentPredictions,
      });

      if (result.error) {
        toast.error(result.error);
      } else {
        clearState(leagueId);
        toast.success("Predictions submitted successfully!");
        router.push(`/poll/leagues/${leagueId}`);
      }
    });
  }, [state, groupStandings, r32TeamIds, knockoutMatches, matches, getKnockoutTeamForMatch, leagueId, competitionId, router]);

  const teamName = useCallback(
    (teamId: string | null): string => {
      if (!teamId) return "TBD";
      return teamMap.get(teamId)?.code ?? "TBD";
    },
    [teamMap]
  );

  function renderGroupStep(groupIndex: number) {
    const groupLetter = GROUPS[groupIndex];
    const groupMatchList = groupMatches.filter((m) => m.group === groupLetter);
    const standings = groupStandings.get(groupLetter) ?? [];

    return (
      <div className="space-y-6">
        <div className="space-y-3">
          {groupMatchList.map((match) => (
            <MatchScoreInput
              key={match.id}
              homeLabel={match.homeTeam?.code ?? "TBD"}
              awayLabel={match.awayTeam?.code ?? "TBD"}
              homeScore={state.matchScores[match.id]?.homeScore ?? 0}
              awayScore={state.matchScores[match.id]?.awayScore ?? 0}
              onChange={(h, a) => updateMatchScore(match.id, h, a)}
            />
          ))}
        </div>

        {standings.length > 0 && (
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Group {groupLetter} Standings</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-8">#</TableHead>
                    <TableHead>Team</TableHead>
                    <TableHead className="w-10 text-center">Pts</TableHead>
                    <TableHead className="w-10 text-center">GD</TableHead>
                    <TableHead className="w-10 text-center">GF</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {standings.map((team, i) => (
                    <TableRow
                      key={team.teamId}
                      className={i < 2 ? "bg-green-50 dark:bg-green-950/20" : i === 2 ? "bg-yellow-50 dark:bg-yellow-950/20" : undefined}
                    >
                      <TableCell className="font-bold">{i + 1}</TableCell>
                      <TableCell className="font-medium">{teamName(team.teamId)}</TableCell>
                      <TableCell className="text-center">{team.points}</TableCell>
                      <TableCell className="text-center">{team.goalDifference}</TableCell>
                      <TableCell className="text-center">{team.goalsScored}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <div className="mt-2 flex gap-3 text-xs text-muted-foreground">
                <span className="flex items-center gap-1">
                  <span className="inline-block size-2 rounded-full bg-green-400" />
                  Qualified (Top 2)
                </span>
                <span className="flex items-center gap-1">
                  <span className="inline-block size-2 rounded-full bg-yellow-400" />
                  Potential 3rd (Best 8)
                </span>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    );
  }

  function renderKnockoutStep(stage: string) {
    const stageMatches = knockoutMatches.filter((m) => {
      if (stage === "THIRD_FINAL") {
        return m.stage === "THIRD_PLACE" || m.stage === "FINAL";
      }
      return m.stage === stage;
    });

    return (
      <div className="space-y-3">
        {stageMatches.map((match) => {
          const homeTeamId = match.stage === "ROUND_OF_32"
            ? match.homeTeamId
            : getKnockoutTeamForMatch(match, "home");
          const awayTeamId = match.stage === "ROUND_OF_32"
            ? match.awayTeamId
            : getKnockoutTeamForMatch(match, "away");

          const homeLabel = homeTeamId
            ? teamName(homeTeamId)
            : (match.placeholderHome ?? "TBD");
          const awayLabel = awayTeamId
            ? teamName(awayTeamId)
            : (match.placeholderAway ?? "TBD");

          const canPredict = !!homeTeamId && !!awayTeamId;

          return (
            <div key={match.id}>
              {match.stage === "FINAL" && stageMatches.length > 1 && (
                <p className="mb-2 text-sm font-semibold">Final</p>
              )}
              {match.stage === "THIRD_PLACE" && (
                <p className="mb-2 text-sm font-semibold">3rd Place</p>
              )}
              <MatchScoreInput
                homeLabel={homeLabel}
                awayLabel={awayLabel}
                homeScore={state.matchScores[match.id]?.homeScore ?? 0}
                awayScore={state.matchScores[match.id]?.awayScore ?? 0}
                onChange={(h, a) => updateMatchScore(match.id, h, a)}
                disabled={!canPredict}
              />
            </div>
          );
        })}
      </div>
    );
  }

  function renderTournamentStep() {
    const finalMatch = matches.find((m) => m.stage === "FINAL");
    let champion = "TBD";
    if (finalMatch) {
      const fHome = getKnockoutTeamForMatch(finalMatch, "home");
      const fAway = getKnockoutTeamForMatch(finalMatch, "away");
      if (fHome && fAway && state.matchScores[finalMatch.id]) {
        champion = teamName(
          getMatchWinner(fHome, fAway, state.matchScores[finalMatch.id].homeScore, state.matchScores[finalMatch.id].awayScore)
        );
      }
    }

    return (
      <div className="space-y-6">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Champion (auto-derived from Final)</CardTitle>
          </CardHeader>
          <CardContent>
            <Badge variant="default" className="text-base">{champion}</Badge>
          </CardContent>
        </Card>

        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="goldenBoot">Golden Boot (Top Scorer)</Label>
            <select
              id="goldenBoot"
              value={state.goldenBootPlayerId}
              onChange={(e) => setPlayerPick("goldenBootPlayerId", e.target.value)}
              className="flex h-8 w-full rounded-lg border border-input bg-background px-3 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="">Select a player...</option>
              {players.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.team.code})
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="goldenBall">Golden Ball (Best Player)</Label>
            <select
              id="goldenBall"
              value={state.goldenBallPlayerId}
              onChange={(e) => setPlayerPick("goldenBallPlayerId", e.target.value)}
              className="flex h-8 w-full rounded-lg border border-input bg-background px-3 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="">Select a player...</option>
              {players.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.team.code})
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>
    );
  }

  function renderReviewStep() {
    const filledGroupMatches = groupMatches.filter(
      (m) => state.matchScores[m.id] !== undefined
    ).length;
    const filledKnockoutMatches = knockoutMatches.filter(
      (m) => state.matchScores[m.id] !== undefined
    ).length;

    const finalMatch = matches.find((m) => m.stage === "FINAL");
    let champion = "TBD";
    if (finalMatch) {
      const fHome = getKnockoutTeamForMatch(finalMatch, "home");
      const fAway = getKnockoutTeamForMatch(finalMatch, "away");
      if (fHome && fAway && state.matchScores[finalMatch.id]) {
        champion = teamName(
          getMatchWinner(fHome, fAway, state.matchScores[finalMatch.id].homeScore, state.matchScores[finalMatch.id].awayScore)
        );
      }
    }

    const goldenBootPlayer = players.find((p) => p.id === state.goldenBootPlayerId);
    const goldenBallPlayer = players.find((p) => p.id === state.goldenBallPlayerId);

    return (
      <div className="space-y-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Prediction Summary</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span>Group stage matches</span>
              <Badge variant="secondary">{filledGroupMatches}/72</Badge>
            </div>
            <div className="flex justify-between">
              <span>Knockout matches</span>
              <Badge variant="secondary">{filledKnockoutMatches}/32</Badge>
            </div>
            <div className="flex justify-between">
              <span>Champion</span>
              <Badge>{champion}</Badge>
            </div>
            <div className="flex justify-between">
              <span>Golden Boot</span>
              <Badge variant="secondary">
                {goldenBootPlayer ? `${goldenBootPlayer.name} (${goldenBootPlayer.team.code})` : "Not selected"}
              </Badge>
            </div>
            <div className="flex justify-between">
              <span>Golden Ball</span>
              <Badge variant="secondary">
                {goldenBallPlayer ? `${goldenBallPlayer.name} (${goldenBallPlayer.team.code})` : "Not selected"}
              </Badge>
            </div>
          </CardContent>
        </Card>

        <Button
          onClick={handleSubmit}
          disabled={isPending}
          className="w-full"
          size="lg"
        >
          {isPending ? (
            <>
              <Loader2 className="mr-2 size-4 animate-spin" />
              Submitting…
            </>
          ) : (
            "Submit All Predictions"
          )}
        </Button>
      </div>
    );
  }

  function renderCurrentStep() {
    const step = state.currentStep;
    if (step >= 1 && step <= 12) return renderGroupStep(step - 1);
    if (step === 13) return renderKnockoutStep("ROUND_OF_32");
    if (step === 14) return renderKnockoutStep("ROUND_OF_16");
    if (step === 15) return renderKnockoutStep("QUARTER_FINAL");
    if (step === 16) return renderKnockoutStep("SEMI_FINAL");
    if (step === 17) return renderKnockoutStep("THIRD_FINAL");
    if (step === 18) return renderTournamentStep();
    if (step === 19) return renderReviewStep();
    return null;
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="text-base">
            Step {state.currentStep}/{TOTAL_STEPS}: {getStepLabel(state.currentStep)}
          </CardTitle>
          <Badge variant="secondary">
            {Math.round((state.currentStep / TOTAL_STEPS) * 100)}%
          </Badge>
        </div>
        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-primary transition-all"
            style={{ width: `${(state.currentStep / TOTAL_STEPS) * 100}%` }}
          />
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        {renderCurrentStep()}

        <div className="flex justify-between pt-4">
          <Button
            variant="outline"
            onClick={() => goToStep(state.currentStep - 1)}
            disabled={state.currentStep === 1}
          >
            <ChevronLeft className="mr-1 size-4" />
            Previous
          </Button>
          {state.currentStep < TOTAL_STEPS && (
            <Button onClick={() => goToStep(state.currentStep + 1)}>
              Next
              <ChevronRight className="ml-1 size-4" />
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
