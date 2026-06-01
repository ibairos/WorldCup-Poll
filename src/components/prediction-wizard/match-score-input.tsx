"use client";

import { useEffect, useRef, useState } from "react";
import { Input } from "@/components/ui/input";

interface MatchScoreInputProps {
  homeLabel: string;
  awayLabel: string;
  homeScore: number | undefined;
  awayScore: number | undefined;
  onChange: (homeScore: number, awayScore: number) => void;
  disabled?: boolean;
}

function toInputValue(score: number | undefined): string {
  return score === undefined ? "" : String(score);
}

export function MatchScoreInput({
  homeLabel,
  awayLabel,
  homeScore,
  awayScore,
  onChange,
  disabled = false,
}: MatchScoreInputProps) {
  const awayRef = useRef<HTMLInputElement>(null);
  const [homeStr, setHomeStr] = useState<string>(() => toInputValue(homeScore));
  const [awayStr, setAwayStr] = useState<string>(() => toInputValue(awayScore));

  useEffect(() => {
    setHomeStr(toInputValue(homeScore));
  }, [homeScore]);

  useEffect(() => {
    setAwayStr(toInputValue(awayScore));
  }, [awayScore]);

  function handleHomeChange(raw: string) {
    if (raw === "") {
      setHomeStr("");
      return;
    }
    const parsed = parseInt(raw, 10);
    if (Number.isNaN(parsed)) return;
    const clamped = Math.max(0, Math.min(20, parsed));
    setHomeStr(String(clamped));
    if (awayStr !== "") {
      onChange(clamped, parseInt(awayStr, 10));
    } else if (homeScore === undefined && awayScore === undefined) {
      setTimeout(() => awayRef.current?.focus(), 0);
    }
  }

  function handleAwayChange(raw: string) {
    if (raw === "") {
      setAwayStr("");
      return;
    }
    const parsed = parseInt(raw, 10);
    if (Number.isNaN(parsed)) return;
    const clamped = Math.max(0, Math.min(20, parsed));
    setAwayStr(String(clamped));
    if (homeStr !== "") {
      onChange(parseInt(homeStr, 10), clamped);
    }
  }

  return (
    <div className="flex items-center gap-2">
      <span className="min-w-[5rem] flex-1 truncate text-right text-sm font-medium" title={homeLabel}>
        {homeLabel}
      </span>
      <Input
        type="number"
        min={0}
        max={20}
        inputMode="numeric"
        value={homeStr}
        placeholder="–"
        onChange={(e) => handleHomeChange(e.target.value)}
        className="w-14 text-center"
        disabled={disabled}
      />
      <span className="text-sm text-muted-foreground">–</span>
      <Input
        ref={awayRef}
        type="number"
        min={0}
        max={20}
        inputMode="numeric"
        value={awayStr}
        placeholder="–"
        onChange={(e) => handleAwayChange(e.target.value)}
        className="w-14 text-center"
        disabled={disabled}
      />
      <span className="min-w-[5rem] flex-1 truncate text-sm font-medium" title={awayLabel}>
        {awayLabel}
      </span>
    </div>
  );
}
