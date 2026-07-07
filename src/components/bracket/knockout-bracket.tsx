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
  pointsByMatchId?: Record<string, number>;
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

interface TreeNode {
  match: BracketMatch;
  homeSource: TreeNode | null;
  awaySource: TreeNode | null;
}

function buildTree(
  match: BracketMatch,
  byNumber: Map<number, BracketMatch>
): TreeNode {
  let homeSource: TreeNode | null = null;
  let awaySource: TreeNode | null = null;

  const homeNum = parseWinnerMatch(match.placeholderHome);
  const awayNum = parseWinnerMatch(match.placeholderAway);

  if (homeNum != null) {
    const sourceMatch = byNumber.get(homeNum);
    if (sourceMatch) {
      homeSource = buildTree(sourceMatch, byNumber);
    }
  }
  if (awayNum != null) {
    const sourceMatch = byNumber.get(awayNum);
    if (sourceMatch) {
      awaySource = buildTree(sourceMatch, byNumber);
    }
  }

  return { match, homeSource, awaySource };
}

function parseWinnerMatch(placeholder: string | null): number | null {
  if (!placeholder) return null;
  const m = /^Winner Match (\d+)$/i.exec(placeholder);
  return m ? parseInt(m[1]) : null;
}

function MatchCardWrapper({
  match,
  teamLabel,
  interactive,
  matchScores,
  knockoutAdvancers,
  pointsByMatchId,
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
  pointsByMatchId?: Record<string, number>;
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
  let advancerSide: "home" | "away" | null = null;
  if (advancer && advancer === homeTeamId) advancerSide = "home";
  else if (advancer && advancer === awayTeamId) advancerSide = "away";

  // When the parent didn't provide an explicit advancer, fall back to the
  // stored actual result on the match itself: first the admin-set
  // `advancingTeamId`, then a decisive penalty shootout.
  if (advancerSide === null && homeScore === awayScore && homeScore != null) {
    if (match.advancingTeamId && match.advancingTeamId === homeTeamId) advancerSide = "home";
    else if (match.advancingTeamId && match.advancingTeamId === awayTeamId) advancerSide = "away";
    else if (match.homePenaltyScore != null && match.awayPenaltyScore != null) {
      if (match.homePenaltyScore > match.awayPenaltyScore) advancerSide = "home";
      else if (match.awayPenaltyScore > match.homePenaltyScore) advancerSide = "away";
    }
  }

  const homeAdvancerSelected = advancerSide === "home";
  const awayAdvancerSelected = advancerSide === "away";

  const winningSide = getWinningSide(homeScore, awayScore, advancerSide);

  const pointsEarned = pointsByMatchId?.[match.id];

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
      pointsEarned={pointsEarned}
      onScoreChange={updateMatchScore ? (h, a) => updateMatchScore(match.id, h, a) : undefined}
      onAdvancerSelect={setKnockoutAdvancer && homeTeamId && awayTeamId ? (side) => {
        setKnockoutAdvancer(match.id, side === "home" ? homeTeamId! : awayTeamId!);
      } : undefined}
      compact={compact}
    />
  );
}

function BracketNode({
  node,
  sharedProps,
  isLeaf,
}: {
  node: TreeNode;
  sharedProps: {
    teamLabel: KnockoutBracketProps["teamLabel"];
    interactive?: boolean;
    matchScores?: Record<string, MatchScoreData>;
    knockoutAdvancers?: Record<string, string>;
    pointsByMatchId?: Record<string, number>;
    getKnockoutTeamForMatch?: KnockoutBracketProps["getKnockoutTeamForMatch"];
    updateMatchScore?: KnockoutBracketProps["updateMatchScore"];
    setKnockoutAdvancer?: KnockoutBracketProps["setKnockoutAdvancer"];
  };
  isLeaf?: boolean;
}) {
  const hasSources = node.homeSource || node.awaySource;

  if (!hasSources) {
    return (
      <div className="flex items-center">
        <MatchCardWrapper
          match={node.match}
          compact
          {...sharedProps}
        />
      </div>
    );
  }

  return (
    <div className="flex items-center">
      {/* Source matches column */}
      <div className="flex flex-col gap-1">
        {node.homeSource && (
          <BracketNode node={node.homeSource} sharedProps={sharedProps} />
        )}
        {node.awaySource && (
          <BracketNode node={node.awaySource} sharedProps={sharedProps} />
        )}
      </div>

      {/* Connector bracket */}
      <div className="flex flex-col items-stretch w-5 self-stretch">
        <div className="flex-1 border-t-2 border-r-2 border-border rounded-tr-sm" />
        <div className="flex-1 border-b-2 border-r-2 border-border rounded-br-sm" />
      </div>
      <div className="w-2 border-t-2 border-border" />

      {/* This match */}
      <MatchCardWrapper
        match={node.match}
        compact={!isLeaf}
        {...sharedProps}
      />
    </div>
  );
}

export function KnockoutBracket({
  knockoutMatches,
  teamLabel,
  interactive = false,
  matchScores,
  knockoutAdvancers,
  pointsByMatchId,
  getKnockoutTeamForMatch,
  updateMatchScore,
  setKnockoutAdvancer,
}: KnockoutBracketProps) {
  const t = useTranslations("stages");

  const { tree, thirdPlaceMatch, roundLabels } = useMemo(() => {
    const byNumber = new Map<number, BracketMatch>();
    for (const m of knockoutMatches) {
      byNumber.set(m.matchNumber, m);
    }

    const finalMatch = knockoutMatches.find((m) => m.stage === "FINAL");
    const thirdPlace = knockoutMatches.find((m) => m.stage === "THIRD_PLACE") ?? null;

    const treeRoot = finalMatch ? buildTree(finalMatch, byNumber) : null;

    const labels = new Set<string>();
    for (const m of knockoutMatches) {
      if (m.stage !== "THIRD_PLACE") labels.add(m.stage);
    }

    return { tree: treeRoot, thirdPlaceMatch: thirdPlace, roundLabels: labels };
  }, [knockoutMatches]);

  const sharedProps = {
    teamLabel,
    interactive,
    matchScores,
    knockoutAdvancers,
    pointsByMatchId,
    getKnockoutTeamForMatch,
    updateMatchScore,
    setKnockoutAdvancer,
  };

  const stageOrder = ["ROUND_OF_32", "ROUND_OF_16", "QUARTER_FINAL", "SEMI_FINAL", "FINAL"];

  return (
    <div className="space-y-4">
      {/* Round labels header */}
      <div className="overflow-x-auto">
        <div className="flex items-center gap-6 min-w-max px-2 text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
          {stageOrder.filter((s) => roundLabels.has(s)).map((stage) => (
            <span key={stage}>{t(stage)}</span>
          ))}
        </div>
      </div>

      {/* Bracket tree */}
      <div className="overflow-x-auto pb-4">
        <div className="min-w-max px-2">
          {tree && (
            <BracketNode node={tree} sharedProps={sharedProps} isLeaf />
          )}
        </div>
      </div>

      {/* Third place match */}
      {thirdPlaceMatch && (
        <div className="flex flex-col items-center gap-1 pt-2 border-t">
          <span className="text-xs font-semibold text-muted-foreground">
            {t("THIRD_PLACE")}
          </span>
          <MatchCardWrapper
            match={thirdPlaceMatch}
            compact={false}
            {...sharedProps}
          />
        </div>
      )}
    </div>
  );
}
