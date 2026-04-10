"use client";

import { Input } from "@/components/ui/input";

interface MatchScoreInputProps {
  homeLabel: string;
  awayLabel: string;
  homeScore: number;
  awayScore: number;
  onChange: (homeScore: number, awayScore: number) => void;
  disabled?: boolean;
}

export function MatchScoreInput({
  homeLabel,
  awayLabel,
  homeScore,
  awayScore,
  onChange,
  disabled = false,
}: MatchScoreInputProps) {
  return (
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
          onChange(newHome, awayScore);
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
          onChange(homeScore, newAway);
        }}
        className="w-14 text-center"
        disabled={disabled}
      />
      <span className="w-20 truncate text-sm font-medium" title={awayLabel}>
        {awayLabel}
      </span>
    </div>
  );
}
