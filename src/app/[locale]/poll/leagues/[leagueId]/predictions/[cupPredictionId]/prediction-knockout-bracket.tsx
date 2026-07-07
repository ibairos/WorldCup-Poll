"use client";

import { useCallback } from "react";
import { useTranslations } from "next-intl";
import { KnockoutBracket } from "@/components/bracket/knockout-bracket";
import { translatePlaceholder } from "@/lib/team-display";
import type { BracketMatch } from "@/lib/bracket-utils";

interface PredictionKnockoutBracketProps {
  knockoutMatches: BracketMatch[];
  teamLabels: Record<string, string>;
  matchScores: Record<string, { homeScore: number; awayScore: number }>;
  knockoutAdvancers: Record<string, string>;
  pointsByMatchId?: Record<string, number>;
}

export function PredictionKnockoutBracket({
  knockoutMatches,
  teamLabels,
  matchScores,
  knockoutAdvancers,
  pointsByMatchId,
}: PredictionKnockoutBracketProps) {
  const tc = useTranslations("common");
  const tPh = useTranslations("placeholders");

  const teamLabel = useCallback(
    (teamId: string | null, placeholder?: string | null): string => {
      if (teamId && teamLabels[teamId]) return teamLabels[teamId];
      if (placeholder) return translatePlaceholder(placeholder, tPh);
      return tc("tbd");
    },
    [teamLabels, tPh, tc]
  );

  return (
    <KnockoutBracket
      knockoutMatches={knockoutMatches}
      teamLabel={teamLabel}
      matchScores={matchScores}
      knockoutAdvancers={knockoutAdvancers}
      pointsByMatchId={pointsByMatchId}
    />
  );
}
