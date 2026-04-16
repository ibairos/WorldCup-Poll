"use client";

import { useCallback } from "react";
import { useTranslations } from "next-intl";
import { KnockoutBracket } from "@/components/bracket/knockout-bracket";
import { translatePlaceholder } from "@/lib/team-display";
import type { BracketMatch } from "@/lib/bracket-utils";

interface MatchesKnockoutBracketProps {
  knockoutMatches: BracketMatch[];
  teamLabels: Record<string, string>;
}

export function MatchesKnockoutBracket({ knockoutMatches, teamLabels }: MatchesKnockoutBracketProps) {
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
    />
  );
}
