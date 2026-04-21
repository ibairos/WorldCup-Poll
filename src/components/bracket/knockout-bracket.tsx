"use client";

import { useMemo } from "react";
import { useTranslations } from "next-intl";
import { buildLinearBracketData, type BracketMatch } from "@/lib/bracket-utils";
import { BracketMatchCard } from "./bracket-match-card";

interface MatchScoreData {
  homeScore: number;
  awayScore: number;
}

interface KnockoutBracketProps<T extends BracketMatch = BracketMatch> {
  knockoutMatches: T[];
  teamLabel: (teamId: string | null, placeholder?: string | null) => string;
  interactive?: boolean;
  matchScores?: Record<string, MatchScoreData>;
  knockoutAdvancers?: Record<string, string>;
  getKnockoutTeamForMatch?: (match: T, side: "home" | "away") => string | null;
  updateMatchScore?: (matchId: string, homeScore: number, awayScore: number) => void;
  setKnockoutAdvancer?: (matchId: string, teamId: string) => void;
}

function getWinningSide(
  homeScore: number | null | undefined,
  awayScore: number | null | undefined,
  advancerSide?: "home" | "away" | null
): "home" | "away" | null {
  if (homeScore == null || awayScore == null) return null;
  if (homeScore > awayScore) return "home";
  if (awayScore > homeScore) return "away";
  return advancerSide ?? null;
}

function MatchCard({
  match,
  teamLabel,
  interactive,
  matchScores,
  knockoutAdvancers,
  getKnockoutTeamForMatch,
  updateMatchScore,
  setKnockoutAdvancer,
  compact,
}: {
  match: BracketMatch;
  teamLabel: KnockoutBracketProps["teamLabel"];
  interactive?: boolean;
  matchScores?: Record<string, MatchScoreData>;
  knockoutAdvancers?: Record<string, string>;
  getKnockoutTeamForMatch?: KnockoutBracketProps["getKnockoutTeamForMatch"];
  updateMatchScore?: KnockoutBracketProps["updateMatchScore"];
  setKnockoutAdvancer?: KnockoutBracketProps["setKnockoutAdvancer"];
  compact?: boolean;
}) {
  let homeTeamId: string | null = match.homeTeamId;
  let awayTeamId: string | null = match.awayTeamId;
  let homeScore: number | null | undefined = match.homeScore;
  let awayScore: number | null | undefined = match.awayScore;

  if (interactive && getKnockoutTeamForMatch) {
    homeTeamId = getKnockoutTeamForMatch(match, "home");
    awayTeamId = getKnockoutTeamForMatch(match, "away");
    const score = matchScores?.[match.id];
    homeScore = score?.homeScore;
    awayScore = score?.awayScore;
  }

  const homeLabel = teamLabel(homeTeamId, match.placeholderHome);
  const awayLabel = teamLabel(awayTeamId, match.placeholderAway);

  const canPredict = interactive ? !!homeTeamId && !!awayTeamId : true;
  const hasScore = homeScore != null && awayScore != null;
  const isDraw = hasScore && homeScore === awayScore;

  const advancer = knockoutAdvancers?.[match.id];
  const homeAdvancerSelected = !!advancer && advancer === homeTeamId;
  const awayAdvancerSelected = !!advancer && advancer === awayTeamId;

  let advancerSide: "home" | "away" | null = null;
  if (homeAdvancerSelected) advancerSide = "home";
  if (awayAdvancerSelected) advancerSide = "away";

  const winningSide = getWinningSide(homeScore, awayScore, advancerSide);

  return (
    <BracketMatchCard
      matchId={match.id}
      matchNumber={match.matchNumber}
      homeLabel={homeLabel}
      awayLabel={awayLabel}
      homeScore={homeScore}
      awayScore={awayScore}
      homePenaltyScore={match.homePenaltyScore}
      awayPenaltyScore={match.awayPenaltyScore}
      winningSide={winningSide}
      interactive={interactive}
      disabled={!canPredict}
      isDraw={isDraw}
      homeAdvancerSelected={homeAdvancerSelected}
      awayAdvancerSelected={awayAdvancerSelected}
      onScoreChange={updateMatchScore ? (h, a) => updateMatchScore(match.id, h, a) : undefined}
      onAdvancerSelect={setKnockoutAdvancer && homeTeamId && awayTeamId ? (side) => {
        setKnockoutAdvancer(match.id, side === "home" ? homeTeamId! : awayTeamId!);
      } : undefined}
      compact={compact}
    />
  );
}

function RoundColumn({
  matches,
  roundIndex,
  totalRounds,
  teamLabel,
  interactive,
  matchScores,
  knockoutAdvancers,
  getKnockoutTeamForMatch,
  updateMatchScore,
  setKnockoutAdvancer,
}: {
  matches: BracketMatch[];
  roundIndex: number;
  totalRounds: number;
  teamLabel: KnockoutBracketProps["teamLabel"];
  interactive?: boolean;
  matchScores?: Record<string, MatchScoreData>;
  knockoutAdvancers?: Record<string, string>;
  getKnockoutTeamForMatch?: KnockoutBracketProps["getKnockoutTeamForMatch"];
  updateMatchScore?: KnockoutBracketProps["updateMatchScore"];
  setKnockoutAdvancer?: KnockoutBracketProps["setKnockoutAdvancer"];
}) {
  const spacing = Math.pow(2, roundIndex);

  return (
    <div
      className="flex flex-col justify-around shrink-0"
      style={{ gap: `${spacing * 4}px` }}
    >
      {matches.map((match) => (
        <MatchCard
          key={match.id}
          match={match}
          teamLabel={teamLabel}
          interactive={interactive}
          matchScores={matchScores}
          knockoutAdvancers={knockoutAdvancers}
          getKnockoutTeamForMatch={getKnockoutTeamForMatch}
          updateMatchScore={updateMatchScore}
          setKnockoutAdvancer={setKnockoutAdvancer}
          compact={roundIndex < totalRounds - 1}
        />
      ))}
    </div>
  );
}

function ConnectorColumn({
  pairCount,
  roundIndex,
}: {
  pairCount: number;
  roundIndex: number;
}) {
  const spacing = Math.pow(2, roundIndex);

  return (
    <div
      className="flex flex-col justify-around shrink-0"
      style={{ gap: `${spacing * 4}px`, width: "20px" }}
    >
      {Array.from({ length: pairCount }).map((_, i) => (
        <div key={i} className="flex flex-col items-stretch" style={{ gap: `${spacing * 4}px` }}>
          <div className="flex items-center" style={{ height: "0px" }}>
            <div className="flex-1 border-t-2 border-border" />
          </div>
          <div className="relative">
            <div
              className="absolute right-0 border-2 border-border border-l-0 border-r-2 rounded-r-sm"
              style={{
                top: `-${spacing * 2 + (spacing - 1) * 2}px`,
                bottom: `-${spacing * 2 + (spacing - 1) * 2}px`,
                width: "10px",
              }}
            />
            <div className="border-t-2 border-border ml-auto" style={{ width: "10px" }} />
          </div>
          <div className="flex items-center" style={{ height: "0px" }}>
            <div className="flex-1 border-t-2 border-border" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function KnockoutBracket({
  knockoutMatches,
  teamLabel,
  interactive = false,
  matchScores,
  knockoutAdvancers,
  getKnockoutTeamForMatch,
  updateMatchScore,
  setKnockoutAdvancer,
}: KnockoutBracketProps) {
  const t = useTranslations("stages");

  const bracket = useMemo(
    () => buildLinearBracketData(knockoutMatches),
    [knockoutMatches]
  );

  const sharedProps = {
    teamLabel,
    interactive,
    matchScores,
    knockoutAdvancers,
    getKnockoutTeamForMatch,
    updateMatchScore,
    setKnockoutAdvancer,
  };

  return (
    <div className="space-y-4">
      <div className="overflow-x-auto pb-4">
        <div className="inline-flex items-stretch gap-0 min-w-max px-2 py-4">
          {bracket.rounds.map((round, idx) => {
            const elements = [];

            elements.push(
              <div key={`round-${round.stage}`} className="flex flex-col">
                <div className="mb-2 text-center">
                  <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
                    {t(round.label)}
                  </span>
                </div>
                <RoundColumn
                  matches={round.matches}
                  roundIndex={idx}
                  totalRounds={bracket.rounds.length}
                  {...sharedProps}
                />
              </div>
            );

            if (idx < bracket.rounds.length - 1) {
              const nextRound = bracket.rounds[idx + 1];
              elements.push(
                <ConnectorColumn
                  key={`connector-${round.stage}`}
                  pairCount={nextRound.matches.length}
                  roundIndex={idx}
                />
              );
            }

            return elements;
          }).flat()}
        </div>
      </div>

      {bracket.thirdPlace && (
        <div className="flex flex-col items-center gap-1 pt-2 border-t">
          <span className="text-xs font-semibold text-muted-foreground">
            {t("THIRD_PLACE")}
          </span>
          <MatchCard
            match={bracket.thirdPlace}
            teamLabel={teamLabel}
            interactive={interactive}
            matchScores={matchScores}
            knockoutAdvancers={knockoutAdvancers}
            getKnockoutTeamForMatch={getKnockoutTeamForMatch}
            updateMatchScore={updateMatchScore}
            setKnockoutAdvancer={setKnockoutAdvancer}
            compact={false}
          />
        </div>
      )}
    </div>
  );
}
