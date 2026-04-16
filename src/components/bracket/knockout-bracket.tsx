"use client";

import { useMemo } from "react";
import { useTranslations } from "next-intl";
import { Trophy } from "lucide-react";
import { cn } from "@/lib/utils";
import { buildBracketData, type BracketMatch } from "@/lib/bracket-utils";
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
  compact,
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
  compact?: boolean;
}) {
  const spacing = Math.pow(2, roundIndex);

  return (
    <div className="flex flex-col justify-around" style={{ gap: `${spacing * 4}px` }}>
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
          compact={compact}
        />
      ))}
    </div>
  );
}

function ConnectorColumn({
  pairCount,
  roundIndex,
  direction,
}: {
  pairCount: number;
  roundIndex: number;
  direction: "ltr" | "rtl";
}) {
  const spacing = Math.pow(2, roundIndex);

  return (
    <div
      className="flex flex-col justify-around"
      style={{ gap: `${spacing * 4}px`, width: "20px" }}
    >
      {Array.from({ length: pairCount }).map((_, i) => (
        <div key={i} className="flex flex-col items-stretch" style={{ gap: `${spacing * 4}px` }}>
          <div className="flex items-center" style={{ height: "0px" }}>
            <div className={cn(
              "flex-1 border-t-2 border-border",
              direction === "ltr" ? "border-r-0" : "border-l-0"
            )} />
          </div>
          <div className="relative">
            <div className={cn(
              "absolute border-2 border-border",
              direction === "ltr" ? "right-0 border-l-0 border-r-2 rounded-r-sm" : "left-0 border-r-0 border-l-2 rounded-l-sm"
            )} style={{
              top: `-${spacing * 2 + (spacing - 1) * 2}px`,
              bottom: `-${spacing * 2 + (spacing - 1) * 2}px`,
              width: "10px",
            }} />
            <div className={cn(
              "border-t-2 border-border",
              direction === "ltr" ? "ml-auto" : "mr-auto"
            )} style={{ width: "10px" }} />
          </div>
          <div className="flex items-center" style={{ height: "0px" }}>
            <div className={cn(
              "flex-1 border-t-2 border-border",
              direction === "ltr" ? "border-r-0" : "border-l-0"
            )} />
          </div>
        </div>
      ))}
    </div>
  );
}

function BracketHalf({
  r32,
  r16,
  qf,
  sf,
  direction,
  teamLabel,
  interactive,
  matchScores,
  knockoutAdvancers,
  getKnockoutTeamForMatch,
  updateMatchScore,
  setKnockoutAdvancer,
  compact,
}: {
  r32: BracketMatch[];
  r16: BracketMatch[];
  qf: BracketMatch[];
  sf: BracketMatch;
  direction: "ltr" | "rtl";
  teamLabel: KnockoutBracketProps["teamLabel"];
  interactive?: boolean;
  matchScores?: Record<string, MatchScoreData>;
  knockoutAdvancers?: Record<string, string>;
  getKnockoutTeamForMatch?: KnockoutBracketProps["getKnockoutTeamForMatch"];
  updateMatchScore?: KnockoutBracketProps["updateMatchScore"];
  setKnockoutAdvancer?: KnockoutBracketProps["setKnockoutAdvancer"];
  compact?: boolean;
}) {
  const sharedProps = { teamLabel, interactive, matchScores, knockoutAdvancers, getKnockoutTeamForMatch, updateMatchScore, setKnockoutAdvancer, compact };

  const rounds = [
    { matches: r32, round: 0 },
    { matches: r16, round: 1 },
    { matches: qf, round: 2 },
    { matches: [sf], round: 3 },
  ];

  const orderedRounds = direction === "rtl" ? [...rounds].reverse() : rounds;

  return (
    <div className={cn("flex items-center gap-0", direction === "rtl" && "flex-row")}>
      {orderedRounds.map((round, idx) => {
        const elements = [];

        elements.push(
          <RoundColumn
            key={`round-${round.round}`}
            matches={round.matches}
            roundIndex={round.round}
            totalRounds={4}
            {...sharedProps}
          />
        );

        const isLastInDirection = direction === "ltr" ? idx === orderedRounds.length - 1 : idx === 0;
        const nextRoundIdx = direction === "ltr" ? idx + 1 : idx - 1;

        if (!isLastInDirection && nextRoundIdx >= 0 && nextRoundIdx < orderedRounds.length) {
          const connectorPairCount = direction === "ltr"
            ? orderedRounds[nextRoundIdx].matches.length
            : round.matches.length > 1
              ? round.matches.length / 2
              : 0;

          if (connectorPairCount > 0) {
            elements.push(
              <ConnectorColumn
                key={`connector-${round.round}`}
                pairCount={connectorPairCount}
                roundIndex={direction === "ltr" ? round.round : orderedRounds[nextRoundIdx].round}
                direction={direction}
              />
            );
          }
        }

        return elements;
      }).flat()}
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
  const tc = useTranslations("common");

  const bracket = useMemo(
    () => buildBracketData(knockoutMatches),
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
    compact: true,
  };

  return (
    <div className="space-y-6">
      <div className="overflow-x-auto pb-4">
        <div className="inline-flex items-center gap-0 min-w-max px-2 py-4">
          {/* Left half: R32 → R16 → QF → SF (left-to-right) */}
          <BracketHalf
            r32={bracket.leftR32}
            r16={bracket.leftR16}
            qf={bracket.leftQF}
            sf={bracket.leftSF}
            direction="ltr"
            {...sharedProps}
          />

          {/* Final - center trophy */}
          <div className="flex flex-col items-center mx-4 gap-2">
            <div className="flex items-center justify-center rounded-full bg-gold/20 p-2">
              <Trophy className="size-5 text-gold" />
            </div>
            <MatchCard
              match={bracket.final}
              teamLabel={teamLabel}
              interactive={interactive}
              matchScores={matchScores}
              knockoutAdvancers={knockoutAdvancers}
              getKnockoutTeamForMatch={getKnockoutTeamForMatch}
              updateMatchScore={updateMatchScore}
              setKnockoutAdvancer={setKnockoutAdvancer}
              compact={false}
            />
            <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
              {t("FINAL")}
            </span>
          </div>

          {/* Right half: SF → QF → R16 → R32 (right-to-left) */}
          <BracketHalf
            r32={bracket.rightR32}
            r16={bracket.rightR16}
            qf={bracket.rightQF}
            sf={bracket.rightSF}
            direction="rtl"
            {...sharedProps}
          />
        </div>
      </div>

      {/* Round labels */}
      <div className="overflow-x-auto">
        <div className="flex items-center justify-between min-w-max px-2 text-[9px] font-semibold text-muted-foreground uppercase tracking-wider">
          <span>{t("ROUND_OF_32")}</span>
          <span>{t("ROUND_OF_16")}</span>
          <span>{t("QUARTER_FINAL")}</span>
          <span>{t("SEMI_FINAL")}</span>
          <span>{t("FINAL")}</span>
          <span>{t("SEMI_FINAL")}</span>
          <span>{t("QUARTER_FINAL")}</span>
          <span>{t("ROUND_OF_16")}</span>
          <span>{t("ROUND_OF_32")}</span>
        </div>
      </div>

      {/* Third place match */}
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
