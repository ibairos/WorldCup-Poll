"use client";

import { useRef } from "react";
import { Input } from "@/components/ui/input";

interface MatchScoreInputProps {
  homeLabel: string;
  awayLabel: string;
  homeScore: number | undefined;
  awayScore: number | undefined;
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
  const isTouched = homeScore !== undefined && awayScore !== undefined;
  const awayRef = useRef<HTMLInputElement>(null);

  return (
    <div className="flex items-center gap-2">
      <span className="min-w-[5rem] flex-1 truncate text-right text-sm font-medium" title={homeLabel}>
        {homeLabel}
      </span>
      <Input
        type="number"
        min={0}
        max={20}
        value={isTouched ? homeScore : ""}
        placeholder="–"
        onChange={(e) => {
          const raw = e.target.value;
          if (raw === "") return;
          const newHome = Math.max(0, parseInt(raw) || 0);
          if (!isTouched) {
            onChange(newHome, 0);
            setTimeout(() => awayRef.current?.focus(), 0);
          } else {
            onChange(newHome, awayScore ?? 0);
          }
        }}
        className="w-14 text-center"
        disabled={disabled}
      />
      <span className="text-sm text-muted-foreground">–</span>
      <Input
        ref={awayRef}
        type="number"
        min={0}
        max={20}
        value={isTouched ? awayScore : ""}
        placeholder="–"
        onChange={(e) => {
          const raw = e.target.value;
          if (raw === "") return;
          const newAway = Math.max(0, parseInt(raw) || 0);
          if (!isTouched) {
            onChange(0, newAway);
          } else {
            onChange(homeScore ?? 0, newAway);
          }
        }}
        className="w-14 text-center"
        disabled={disabled}
      />
      <span className="min-w-[5rem] flex-1 truncate text-sm font-medium" title={awayLabel}>
        {awayLabel}
      </span>
    </div>
  );
}
