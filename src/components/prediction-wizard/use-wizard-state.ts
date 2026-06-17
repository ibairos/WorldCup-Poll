import { useState, useCallback, useMemo } from "react";
import {
  computeGroupStandingsFromScores,
  countThirdPlaceSlotsFromMatches,
  deriveR32Teams,
  buildR32PlaceholderMapping,
} from "@/lib/prediction-utils";
import type { MatchScore } from "@/lib/prediction-utils";
import { resolveKnockoutTeam } from "@/lib/bracket-resolution";
import { loadState, saveState } from "./wizard-storage";
import type { MatchData, TeamData, WizardState, MatchScoreEntry, InitialPrediction } from "./types";
import { TOTAL_STEPS } from "./types";

function clearDownstreamAdvancers(
  matchNumber: number,
  allMatches: MatchData[],
  advancers: Record<string, string>
) {
  const pattern = new RegExp(`(Winner|Loser) Match ${matchNumber}$`, "i");
  for (const m of allMatches) {
    if (
      (m.placeholderHome && pattern.test(m.placeholderHome)) ||
      (m.placeholderAway && pattern.test(m.placeholderAway))
    ) {
      delete advancers[m.id];
      clearDownstreamAdvancers(m.matchNumber, allMatches, advancers);
    }
  }
}

function getInitialState(leagueId: string, competitionId: string, matches: MatchData[], initialPrediction?: InitialPrediction): WizardState {
  const saved = loadState(leagueId, competitionId);

  if (saved && initialPrediction) {
    if (!saved.knockoutAdvancers) {
      saved.knockoutAdvancers = {};
    }
    saved.competitionId = competitionId;
    const dbTouchedCount = Object.keys(initialPrediction.matchScores).length;
    const localTouchedCount = saved.touchedMatches?.length ?? 0;
    if (localTouchedCount >= dbTouchedCount) {
      return saved;
    }
  } else if (saved) {
    if (!saved.knockoutAdvancers) {
      saved.knockoutAdvancers = {};
    }
    saved.competitionId = competitionId;
    return saved;
  }

  if (initialPrediction) {
    const matchScores: Record<string, MatchScoreEntry> = {};
    const touchedMatches: string[] = [];
    for (const m of matches) {
      if (initialPrediction.matchScores[m.id]) {
        matchScores[m.id] = initialPrediction.matchScores[m.id];
        touchedMatches.push(m.id);
      }
    }
    return {
      competitionId,
      currentStep: 1,
      matchScores,
      knockoutAdvancers: initialPrediction.knockoutAdvancers ?? {},
      touchedMatches,
      goldenBootPlayerId: initialPrediction.goldenBootPlayerId,
      goldenBallPlayerId: initialPrediction.goldenBallPlayerId,
    };
  }

  return {
    competitionId,
    currentStep: 1,
    matchScores: {},
    knockoutAdvancers: {},
    touchedMatches: [],
    goldenBootPlayerId: "",
    goldenBallPlayerId: "",
  };
}

export function useWizardState(
  leagueId: string,
  competitionId: string,
  matches: MatchData[],
  teams: TeamData[],
  initialPrediction?: InitialPrediction,
  knockoutReentryOnly: boolean = false
) {
  const [state, setState] = useState<WizardState>(() => getInitialState(leagueId, competitionId, matches, initialPrediction));

  const teamCodeById = useMemo(
    () => new Map(teams.map((t) => [t.id, t.code])),
    [teams]
  );

  const groupMatches = useMemo(
    () => matches.filter((m) => m.stage === "GROUP"),
    [matches]
  );

  const knockoutMatches = useMemo(
    () => matches.filter((m) => m.stage !== "GROUP"),
    [matches]
  );

  const r32Matches = useMemo(
    () => matches.filter((m) => m.stage === "ROUND_OF_32"),
    [matches]
  );

  const groupStandings = useMemo(() => {
    const touchedSet = new Set(state.touchedMatches);
    const scores: MatchScore[] = groupMatches
      .filter((m) => m.homeTeamId && m.awayTeamId && state.matchScores[m.id] && touchedSet.has(m.id))
      .map((m) => ({
        matchId: m.id,
        homeTeamId: m.homeTeamId!,
        awayTeamId: m.awayTeamId!,
        homeScore: state.matchScores[m.id].homeScore,
        awayScore: state.matchScores[m.id].awayScore,
        group: m.group!,
      }));
    return computeGroupStandingsFromScores(scores, teamCodeById);
  }, [groupMatches, state.matchScores, state.touchedMatches, teamCodeById]);

  const thirdPlaceSlotCount = useMemo(
    () => countThirdPlaceSlotsFromMatches(r32Matches),
    [r32Matches]
  );

  const r32TeamIds = useMemo(
    () => deriveR32Teams(groupStandings, thirdPlaceSlotCount),
    [groupStandings, thirdPlaceSlotCount]
  );

  const r32PlaceholderMap = useMemo(
    () => buildR32PlaceholderMapping(groupStandings, r32Matches),
    [groupStandings, r32Matches]
  );

  const getKnockoutTeamForMatch = useCallback(
    (match: MatchData, side: "home" | "away"): string | null => {
      return resolveKnockoutTeam(match, side, matches, state.matchScores, state.knockoutAdvancers, r32PlaceholderMap);
    },
    [matches, state.matchScores, state.knockoutAdvancers, r32PlaceholderMap]
  );

  const updateMatchScore = useCallback(
    (matchId: string, homeScore: number, awayScore: number) => {
      setState((prev) => {
        const match = matches.find((m) => m.id === matchId);

        // Group stage is frozen during knockout re-entry (already scored);
        // ignore edits. Round of 32 IS editable in re-entry — its opponents
        // were corrected by the FIFA Annex C fix and users may revise picks.
        if (knockoutReentryOnly && match?.stage === "GROUP") {
          return prev;
        }


        const touched = prev.touchedMatches.includes(matchId)
          ? prev.touchedMatches
          : [...prev.touchedMatches, matchId];
        const newAdvancers = { ...prev.knockoutAdvancers };

        if (homeScore !== awayScore) {
          delete newAdvancers[matchId];
        }

        if (match?.stage === "GROUP") {
          Object.keys(newAdvancers).forEach((key) => delete newAdvancers[key]);
        } else if (match && match.stage !== "GROUP") {
          clearDownstreamAdvancers(match.matchNumber, matches, newAdvancers);
        }

        const next: WizardState = {
          ...prev,
          matchScores: {
            ...prev.matchScores,
            [matchId]: { homeScore, awayScore },
          },
          knockoutAdvancers: newAdvancers,
          touchedMatches: touched,
        };
        saveState(leagueId, next);
        return next;
      });
    },
    [leagueId, matches, knockoutReentryOnly]
  );

  const setKnockoutAdvancer = useCallback(
    (matchId: string, teamId: string) => {
      setState((prev) => {
        const newAdvancers = {
          ...prev.knockoutAdvancers,
          [matchId]: teamId,
        };

        const match = matches.find((m) => m.id === matchId);
        if (match) {
          clearDownstreamAdvancers(match.matchNumber, matches, newAdvancers);
        }

        const next: WizardState = {
          ...prev,
          knockoutAdvancers: newAdvancers,
        };
        saveState(leagueId, next);
        return next;
      });
    },
    [leagueId, matches]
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
      // Golden Boot / Ball are frozen during knockout re-entry.
      if (knockoutReentryOnly) return;
      setState((prev) => {
        const next = { ...prev, [field]: value };
        saveState(leagueId, next);
        return next;
      });
    },
    [leagueId, knockoutReentryOnly]
  );

  return {
    state,
    groupMatches,
    knockoutMatches,
    groupStandings,
    r32TeamIds,
    getKnockoutTeamForMatch,
    updateMatchScore,
    setKnockoutAdvancer,
    goToStep,
    setPlayerPick,
  };
}
