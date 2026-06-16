"use client";

import { useCallback, useEffect, useMemo, useTransition } from "react";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight, Info } from "lucide-react";
import { useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { submitFullCupPredictionAction } from "@/app/[locale]/poll/predictions/actions";
import { GROUPS } from "@/lib/prediction-utils";
import { useWizardState } from "./use-wizard-state";
import { clearState } from "./wizard-storage";
import { GroupStep } from "./group-step";
import { KnockoutStep } from "./knockout-step";
import { TournamentStep } from "./tournament-step";
import { ReviewStep } from "./review-step";
import { KnockoutBracket } from "@/components/bracket/knockout-bracket";
import type { BracketMatch } from "@/lib/bracket-utils";
import { teamDisplayName, translatePlaceholder } from "@/lib/team-display";
import type { MatchData, TeamData, PlayerData, InitialPrediction, MatchScoreEntry } from "./types";
import { TOTAL_STEPS, STEP_LABEL_KEYS, KNOCKOUT_STEP_STAGES, THIRD_PLACE_AND_FINAL } from "./types";

// Wizard steps: 1–12 group stage, 13 Round of 32, 14 Round of 16, 15 QF,
// 16 SF, 17 3rd/Final. During knockout re-entry the group stage AND the
// Round of 32 are frozen (R32 was preserved losslessly), so re-entry starts
// on the Round of 16 (step 14).
const ROUND_OF_32_STEP = 13;
const REENTRY_FIRST_EDITABLE_STEP = 14;

function getWinnerFromScore(
  homeTeamId: string, awayTeamId: string, score: MatchScoreEntry,
  knockoutAdvancers: Record<string, string>, matchId: string
): string | null {
  if (score.homeScore > score.awayScore) return homeTeamId;
  if (score.awayScore > score.homeScore) return awayTeamId;
  return knockoutAdvancers[matchId] || null;
}

function isStepComplete(
  step: number, groupMatches: MatchData[], knockoutMatches: MatchData[],
  touchedMatches: string[], matchScores: Record<string, MatchScoreEntry>,
  knockoutAdvancers: Record<string, string>, goldenBootPlayerId: string,
  goldenBallPlayerId: string,
  getKnockoutTeamForMatch: (match: MatchData, side: "home" | "away") => string | null,
  knockoutReentryOnly: boolean
): boolean {
  const GROUPS_LIST = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J", "K", "L"];
  const touchedSet = new Set(touchedMatches);

  if (step >= 1 && step <= 12) {
    // During knockout re-entry the group stage is frozen and already complete.
    if (knockoutReentryOnly) return true;
    const groupLetter = GROUPS_LIST[step - 1];
    const gMatches = groupMatches.filter((m) => m.group === groupLetter);
    return gMatches.every((m) => touchedSet.has(m.id));
  }

  if (step >= 13 && step <= 17) {
    // During knockout re-entry the Round of 32 is frozen (preserved) and
    // already complete — it is not re-edited.
    if (knockoutReentryOnly && step === ROUND_OF_32_STEP) return true;
    const stageKey = KNOCKOUT_STEP_STAGES[step];
    const stageMatches = knockoutMatches.filter((m) => {
      if (stageKey === THIRD_PLACE_AND_FINAL) {
        return m.stage === "THIRD_PLACE" || m.stage === "FINAL";
      }
      return m.stage === stageKey;
    });
    return stageMatches.every((m) => {
      const home = getKnockoutTeamForMatch(m, "home");
      const away = getKnockoutTeamForMatch(m, "away");
      if (!home || !away) return false;
      if (!touchedSet.has(m.id)) return false;
      const score = matchScores[m.id];
      if (score && score.homeScore === score.awayScore && !knockoutAdvancers[m.id]) return false;
      return true;
    });
  }

  if (step === 18) {
    return knockoutMatches.every((m) => {
      const home = getKnockoutTeamForMatch(m, "home");
      const away = getKnockoutTeamForMatch(m, "away");
      if (!home || !away) return false;
      if (!touchedSet.has(m.id)) return false;
      const score = matchScores[m.id];
      if (score && score.homeScore === score.awayScore && !knockoutAdvancers[m.id]) return false;
      return true;
    });
  }

  if (step === 19) return goldenBootPlayerId !== "" && goldenBallPlayerId !== "";
  return true;
}

interface PredictionWizardProps {
  leagueId: string;
  competitionId: string;
  matches: MatchData[];
  teams: TeamData[];
  players: PlayerData[];
  initialPrediction?: InitialPrediction;
  /**
   * When true, the competition is locked but the knockout-only re-entry window
   * is open: the group-stage steps and the Round of 32 are shown read-only
   * (both were preserved), the wizard starts on the Round of 16 step, and only
   * Round-of-16-onward data is persisted on submit.
   */
  knockoutReentryOnly?: boolean;
}

export function PredictionWizard({
  leagueId, competitionId, matches, teams, players, initialPrediction,
  knockoutReentryOnly = false,
}: PredictionWizardProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const t = useTranslations("wizard");
  const tc = useTranslations("common");
  const te = useTranslations("errors");
  const tTeams = useTranslations("teams");

  const {
    state, groupMatches, knockoutMatches, groupStandings, r32TeamIds,
    getKnockoutTeamForMatch, updateMatchScore, setKnockoutAdvancer, goToStep, setPlayerPick,
  } = useWizardState(leagueId, competitionId, matches, teams, initialPrediction, knockoutReentryOnly);

  // In re-entry mode, jump straight to the first editable knockout step (R16).
  useEffect(() => {
    if (knockoutReentryOnly && state.currentStep < REENTRY_FIRST_EDITABLE_STEP) {
      goToStep(REENTRY_FIRST_EDITABLE_STEP);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [knockoutReentryOnly]);

  useEffect(() => {
    if (state.touchedMatches.length === 0) return;
    const handler = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [state.touchedMatches.length]);

  const teamMap = useMemo(() => {
    const map = new Map<string, TeamData>();
    for (const t of teams) map.set(t.id, t);
    return map;
  }, [teams]);

  const teamName = useCallback(
    (teamId: string | null): string => {
      if (!teamId) return tc("tbd");
      const team = teamMap.get(teamId);
      if (!team) return tc("tbd");
      return teamDisplayName(tTeams(team.code), team.code);
    },
    [teamMap, tc, tTeams]
  );

  const stepLabel = useCallback(
    (step: number): string => {
      const key = STEP_LABEL_KEYS[step];
      return key ? t(key) : `Step ${step}`;
    },
    [t]
  );

  const handleSubmit = useCallback(() => {
    startTransition(async () => {
      const matchPredictions = Object.entries(state.matchScores).map(
        ([matchId, score]) => {
          const matchData = matches.find((m) => m.id === matchId);
          const isKnockout = matchData && matchData.stage !== "GROUP";
          const isDraw = score.homeScore === score.awayScore;
          let predictedHomeTeamId: string | undefined;
          let predictedAwayTeamId: string | undefined;
          if (isKnockout && matchData) {
            predictedHomeTeamId = getKnockoutTeamForMatch(matchData, "home") ?? undefined;
            predictedAwayTeamId = getKnockoutTeamForMatch(matchData, "away") ?? undefined;
          }
          return {
            matchId, predictedHomeScore: score.homeScore, predictedAwayScore: score.awayScore,
            predictedAdvancingTeamId: (isKnockout && isDraw) ? state.knockoutAdvancers[matchId] ?? undefined : undefined,
            predictedHomeTeamId, predictedAwayTeamId,
          };
        }
      );

      const groupPositionPredictions = Array.from(GROUPS).map((group) => {
        const standings = groupStandings.get(group) ?? [];
        const groupTeams = teams.filter((t) => t.group === group);
        const orderedTeams = standings.length >= 4 ? standings : groupTeams.map((t) => ({ teamId: t.id }));
        return {
          group,
          firstPlaceTeamId: orderedTeams[0]?.teamId ?? groupTeams[0]?.id ?? "",
          secondPlaceTeamId: orderedTeams[1]?.teamId ?? groupTeams[1]?.id ?? "",
          thirdPlaceTeamId: orderedTeams[2]?.teamId ?? groupTeams[2]?.id ?? "",
          fourthPlaceTeamId: orderedTeams[3]?.teamId ?? groupTeams[3]?.id ?? "",
        };
      });

      const rawAdvancementPredictions: { stage: string; teamId: string }[] = [];
      for (const teamId of r32TeamIds) {
        rawAdvancementPredictions.push({ stage: "ROUND_OF_32", teamId });
      }
      const stageMap: Record<string, string> = {
        ROUND_OF_16: "ROUND_OF_16", QUARTER_FINAL: "QUARTER_FINAL",
        SEMI_FINAL: "SEMI_FINAL", FINAL: "FINAL",
      };
      for (const km of knockoutMatches) {
        if (km.stage === "ROUND_OF_32" || km.stage === "THIRD_PLACE") continue;
        const homeTeam = getKnockoutTeamForMatch(km, "home");
        const awayTeam = getKnockoutTeamForMatch(km, "away");
        if (homeTeam && awayTeam && state.matchScores[km.id] && stageMap[km.stage]) {
          rawAdvancementPredictions.push({ stage: stageMap[km.stage], teamId: homeTeam });
          rawAdvancementPredictions.push({ stage: stageMap[km.stage], teamId: awayTeam });
        }
      }
      const advancementSet = new Set<string>();
      const advancementPredictions: { stage: string; teamId: string }[] = [];
      for (const ap of rawAdvancementPredictions) {
        const key = `${ap.stage}:${ap.teamId}`;
        if (!advancementSet.has(key)) { advancementSet.add(key); advancementPredictions.push(ap); }
      }

      const finalMatch = matches.find((m) => m.stage === "FINAL");
      let championTeamId = "";
      let runnerUpTeamId = "";
      if (finalMatch) {
        const fHome = getKnockoutTeamForMatch(finalMatch, "home");
        const fAway = getKnockoutTeamForMatch(finalMatch, "away");
        if (fHome && fAway && state.matchScores[finalMatch.id]) {
          const winner = getWinnerFromScore(fHome, fAway, state.matchScores[finalMatch.id], state.knockoutAdvancers, finalMatch.id);
          championTeamId = winner ?? "";
          runnerUpTeamId = winner === fHome ? fAway : winner === fAway ? fHome : "";
        }
      }

      const thirdPlaceMatch = matches.find((m) => m.stage === "THIRD_PLACE");
      let thirdPlaceTeamId = "";
      if (thirdPlaceMatch) {
        const tpHome = getKnockoutTeamForMatch(thirdPlaceMatch, "home");
        const tpAway = getKnockoutTeamForMatch(thirdPlaceMatch, "away");
        if (tpHome && tpAway && state.matchScores[thirdPlaceMatch.id]) {
          const winner = getWinnerFromScore(tpHome, tpAway, state.matchScores[thirdPlaceMatch.id], state.knockoutAdvancers, thirdPlaceMatch.id);
          thirdPlaceTeamId = winner ?? "";
        }
      }

      const tournamentPredictions: { type: string; teamId?: string; playerId?: string }[] = [];
      if (championTeamId) tournamentPredictions.push({ type: "CHAMPION", teamId: championTeamId });
      if (runnerUpTeamId) tournamentPredictions.push({ type: "RUNNER_UP", teamId: runnerUpTeamId });
      if (thirdPlaceTeamId) tournamentPredictions.push({ type: "THIRD_PLACE", teamId: thirdPlaceTeamId });
      if (state.goldenBootPlayerId) tournamentPredictions.push({ type: "GOLDEN_BOOT", playerId: state.goldenBootPlayerId });
      if (state.goldenBallPlayerId) tournamentPredictions.push({ type: "GOLDEN_BALL", playerId: state.goldenBallPlayerId });

      const result = await submitFullCupPredictionAction({
        leagueId, competitionId, matchPredictions, groupPositionPredictions,
        advancementPredictions, tournamentPredictions,
      });

      if (result.error) {
        toast.error(te(result.error));
      } else {
        clearState(leagueId);
        toast.success(t("submitSuccess"));
        router.push(`/poll/leagues/${leagueId}`);
      }
    });
  }, [state, groupStandings, r32TeamIds, knockoutMatches, matches, teams, getKnockoutTeamForMatch, leagueId, competitionId, router, t, te]);

  const tPh = useTranslations("placeholders");

  const bracketTeamLabel = useCallback(
    (teamId: string | null, placeholder?: string | null): string => {
      if (teamId) return teamName(teamId);
      if (placeholder) return translatePlaceholder(placeholder, tPh);
      return tc("tbd");
    },
    [teamName, tPh, tc]
  );

  function renderCurrentStep() {
    const step = state.currentStep;

    if (step >= 1 && step <= 12) {
      return <GroupStep groupIndex={step - 1} groupMatches={groupMatches} matchScores={state.matchScores}
        groupStandings={groupStandings} touchedMatches={state.touchedMatches} teamName={teamName}
        updateMatchScore={updateMatchScore} readOnly={knockoutReentryOnly} />;
    }

    if (step >= 13 && step <= 17) {
      const stageKey = KNOCKOUT_STEP_STAGES[step];
      // The Round of 32 is frozen during knockout re-entry (it was preserved).
      const stepReadOnly = knockoutReentryOnly && step === ROUND_OF_32_STEP;
      return (
        <KnockoutStep
          stage={typeof stageKey === "string" ? stageKey : stageKey[0]}
          knockoutMatches={knockoutMatches}
          matchScores={state.matchScores}
          knockoutAdvancers={state.knockoutAdvancers}
          teamName={teamName}
          getKnockoutTeamForMatch={getKnockoutTeamForMatch}
          updateMatchScore={updateMatchScore}
          setKnockoutAdvancer={setKnockoutAdvancer}
          readOnly={stepReadOnly}
        />
      );
    }

    if (step === 18) {
      return (
        <div className="space-y-3">
          <div className="rounded-lg border border-blue-200 bg-blue-50 p-3 text-sm text-blue-700 dark:border-blue-900 dark:bg-blue-950/30 dark:text-blue-400">
            {t("bracketClickToEdit")}
          </div>
          <KnockoutBracket
            knockoutMatches={knockoutMatches as BracketMatch[]}
            teamLabel={bracketTeamLabel}
            interactive
            matchScores={state.matchScores}
            knockoutAdvancers={state.knockoutAdvancers}
            getKnockoutTeamForMatch={(m, side) => getKnockoutTeamForMatch(m as MatchData, side)}
            updateMatchScore={updateMatchScore}
            setKnockoutAdvancer={setKnockoutAdvancer}
          />
        </div>
      );
    }

    if (step === 19) {
      return <TournamentStep matches={matches} players={players} matchScores={state.matchScores}
        knockoutAdvancers={state.knockoutAdvancers} goldenBootPlayerId={state.goldenBootPlayerId}
        goldenBallPlayerId={state.goldenBallPlayerId} teamName={teamName}
        getKnockoutTeamForMatch={getKnockoutTeamForMatch} setPlayerPick={setPlayerPick} readOnly={knockoutReentryOnly} />;
    }

    if (step === 20) {
      return <ReviewStep matches={matches} groupMatches={groupMatches} knockoutMatches={knockoutMatches}
        players={players} matchScores={state.matchScores} knockoutAdvancers={state.knockoutAdvancers}
        touchedMatches={state.touchedMatches} goldenBootPlayerId={state.goldenBootPlayerId}
        goldenBallPlayerId={state.goldenBallPlayerId} teamName={teamName}
        getKnockoutTeamForMatch={getKnockoutTeamForMatch} onSubmit={handleSubmit} isPending={isPending} />;
    }

    return null;
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="text-base">
            {t("step", { current: state.currentStep, total: TOTAL_STEPS, label: stepLabel(state.currentStep) })}
          </CardTitle>
          <Badge variant="secondary">
            {Math.round((state.currentStep / TOTAL_STEPS) * 100)}%
          </Badge>
        </div>
        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted">
          <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${(state.currentStep / TOTAL_STEPS) * 100}%` }} />
        </div>
        <div className="mt-2 flex gap-1.5 overflow-x-auto pb-1 sm:hidden">
          {Array.from({ length: TOTAL_STEPS }, (_, i) => {
            const stepNum = i + 1;
            const complete = isStepComplete(stepNum, groupMatches, knockoutMatches, state.touchedMatches,
              state.matchScores, state.knockoutAdvancers, state.goldenBootPlayerId, state.goldenBallPlayerId, getKnockoutTeamForMatch, knockoutReentryOnly);
            const isCurrent = stepNum === state.currentStep;
            return (
              <button key={stepNum} onClick={() => goToStep(stepNum)}
                className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium transition-colors ${
                  isCurrent ? "bg-primary text-primary-foreground"
                    : complete ? "bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-400"
                      : "bg-muted text-muted-foreground"
                }`} aria-label={stepLabel(stepNum)}>{stepNum}</button>
            );
          })}
        </div>
        <div className="mt-2 hidden gap-1 sm:flex">
          {Array.from({ length: TOTAL_STEPS }, (_, i) => {
            const stepNum = i + 1;
            const complete = isStepComplete(stepNum, groupMatches, knockoutMatches, state.touchedMatches,
              state.matchScores, state.knockoutAdvancers, state.goldenBootPlayerId, state.goldenBallPlayerId, getKnockoutTeamForMatch, knockoutReentryOnly);
            const isCurrent = stepNum === state.currentStep;
            return (
              <button key={stepNum} onClick={() => goToStep(stepNum)}
                className={`size-2.5 rounded-full transition-colors ${
                  isCurrent ? "bg-primary ring-2 ring-primary/30" : complete ? "bg-green-500" : "bg-muted-foreground/30"
                }`} title={stepLabel(stepNum)} />
            );
          })}
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="flex items-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs text-blue-700 dark:border-blue-900 dark:bg-blue-950/30 dark:text-blue-400">
          <Info className="size-3.5 shrink-0" />
          {t("autoSaved")}
        </div>
        {renderCurrentStep()}
        <div className="flex justify-between pt-4">
          <Button variant="outline" onClick={() => goToStep(state.currentStep - 1)} disabled={state.currentStep === 1}>
            <ChevronLeft className="mr-1 size-4" />
            {tc("previous")}
          </Button>
          {state.currentStep < TOTAL_STEPS && (
            <Button onClick={() => goToStep(state.currentStep + 1)}>
              {tc("next")}
              <ChevronRight className="ml-1 size-4" />
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
