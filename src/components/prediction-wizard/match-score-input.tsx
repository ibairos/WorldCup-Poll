"use client";

import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

interface MatchScoreInputProps {
  homeLabel: string;
  awayLabel: string;
  homeScore: number;
  awayScore: number;
  homePenalty?: number;
  awayPenalty?: number;
  isKnockout?: boolean;
  onChange: (homeScore: number, awayScore: number, homePenalty?: number, awayPenalty?: number) => void;
  disabled?: boolean;
}

export function MatchScoreInput({
  homeLabel,
  awayLabel,
  homeScore,
  awayScore,
  homePenalty,
  awayPenalty,
  isKnockout = false,
  onChange,
  disabled = false,
}: MatchScoreInputProps) {
  const isDraw = isKnockout && homeScore === awayScore;
  const needsPenalties = isDraw && !disabled;

  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-2">
        <span className="w-20 truncate text-right text-sm font-medium" title={homeLabel}>
          {homeLabel}
        </span>
        <Input
          type="number"
          min={0}
          max={20}
          value={homeScore}
          onChange={(e) => {
            const newHome = Math.max(0, parseInt(e.target.value) || 0);
            const penH = newHome === awayScore ? homePenalty : undefined;
            const penA = newHome === awayScore ? awayPenalty : undefined;
            onChange(newHome, awayScore, penH, penA);
          }}
          className="w-14 text-center"
          disabled={disabled}
        />
        <span className="text-sm text-muted-foreground">–</span>
        <Input
          type="number"
          min={0}
          max={20}
          value={awayScore}
          onChange={(e) => {
            const newAway = Math.max(0, parseInt(e.target.value) || 0);
            const penH = homeScore === newAway ? homePenalty : undefined;
            const penA = homeScore === newAway ? awayPenalty : undefined;
            onChange(homeScore, newAway, penH, penA);
          }}
          className="w-14 text-center"
          disabled={disabled}
        />
        <span className="w-20 truncate text-sm font-medium" title={awayLabel}>
          {awayLabel}
        </span>
      </div>

      {needsPenalties && (
        <div className="flex items-center gap-2 pl-1">
          <span className="w-20 truncate text-right text-xs text-muted-foreground">
            Penalties
          </span>
          <Input
            type="number"
            min={0}
            max={20}
            value={homePenalty ?? ""}
            placeholder="–"
            onChange={(e) => {
              const val = e.target.value === "" ? undefined : Math.max(0, parseInt(e.target.value) || 0);
              onChange(homeScore, awayScore, val, awayPenalty);
            }}
            className="w-14 text-center text-xs"
          />
          <span className="text-xs text-muted-foreground">–</span>
          <Input
            type="number"
            min={0}
            max={20}
            value={awayPenalty ?? ""}
            placeholder="–"
            onChange={(e) => {
              const val = e.target.value === "" ? undefined : Math.max(0, parseInt(e.target.value) || 0);
              onChange(homeScore, awayScore, homePenalty, val);
            }}
            className="w-14 text-center text-xs"
          />
          <span className="w-20" />
        </div>
      )}

      {isDraw && (homePenalty === undefined || awayPenalty === undefined || homePenalty === awayPenalty) && !disabled && (
        <div className="flex justify-center">
          <Badge variant="outline" className="text-xs text-amber-600 border-amber-300">
            {homePenalty === undefined || awayPenalty === undefined
              ? "Draw — enter penalties to decide winner"
              : "Penalties are tied — enter different values"}
          </Badge>
        </div>
      )}
    </div>
  );
}
