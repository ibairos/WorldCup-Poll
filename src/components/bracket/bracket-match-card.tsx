"use client";

import { useRef, useState } from "react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

interface BracketMatchCardProps {
  matchId: string;
  matchNumber: number;
  homeLabel: string;
  awayLabel: string;
  homeScore: number | null | undefined;
  awayScore: number | null | undefined;
  homePenaltyScore?: number | null;
  awayPenaltyScore?: number | null;
  winningSide?: "home" | "away" | null;
  interactive?: boolean;
  disabled?: boolean;
  isDraw?: boolean;
  advancerLabel?: string | null;
  homeAdvancerSelected?: boolean;
  awayAdvancerSelected?: boolean;
  pointsEarned?: number;
  onScoreChange?: (homeScore: number, awayScore: number) => void;
  onAdvancerSelect?: (side: "home" | "away") => void;
  compact?: boolean;
}

export function BracketMatchCard({
  matchId,
  matchNumber,
  homeLabel,
  awayLabel,
  homeScore,
  awayScore,
  homePenaltyScore,
  awayPenaltyScore,
  winningSide,
  interactive = false,
  disabled = false,
  isDraw = false,
  homeAdvancerSelected = false,
  awayAdvancerSelected = false,
  pointsEarned,
  onScoreChange,
  onAdvancerSelect,
  compact = false,
}: BracketMatchCardProps) {
  const [editing, setEditing] = useState(false);
  const awayRef = useRef<HTMLInputElement>(null);

  const hasScore = homeScore !== null && homeScore !== undefined && awayScore !== null && awayScore !== undefined;

  const showInteractive = interactive && !disabled;

  if (showInteractive && editing) {
    return (
      <div className="flex flex-col rounded-md border border-primary/40 bg-card shadow-sm">
        <div className="flex items-center gap-1 px-1.5 py-1">
          <span className={cn(
            "flex-1 truncate text-[11px] font-medium text-right",
            hasScore && homeScore! > awayScore! && "text-primary font-bold"
          )}>{homeLabel}</span>
          <Input
            type="number" min={0} max={20}
            value={hasScore ? homeScore : ""}
            placeholder="–"
            onChange={(e) => {
              const raw = e.target.value;
              if (raw === "") return;
              const h = Math.max(0, parseInt(raw) || 0);
              onScoreChange?.(h, hasScore ? awayScore! : 0);
              if (!hasScore) setTimeout(() => awayRef.current?.focus(), 0);
            }}
            className="h-6 w-9 text-center text-xs px-0"
            autoFocus
          />
          <span className="text-[10px] text-muted-foreground">–</span>
          <Input
            ref={awayRef}
            type="number" min={0} max={20}
            value={hasScore ? awayScore : ""}
            placeholder="–"
            onChange={(e) => {
              const raw = e.target.value;
              if (raw === "") return;
              const a = Math.max(0, parseInt(raw) || 0);
              onScoreChange?.(hasScore ? homeScore! : 0, a);
            }}
            className="h-6 w-9 text-center text-xs px-0"
          />
          <span className={cn(
            "flex-1 truncate text-[11px] font-medium",
            hasScore && awayScore! > homeScore! && "text-primary font-bold"
          )}>{awayLabel}</span>
        </div>
        {isDraw && hasScore && homeScore === awayScore && (
          <div className="flex items-center justify-center gap-1 border-t px-1 py-0.5">
            <span className="text-[9px] text-amber-600 dark:text-amber-400">ET/Pens:</span>
            <button
              type="button"
              onClick={() => onAdvancerSelect?.("home")}
              className={cn(
                "rounded px-1.5 py-0.5 text-[9px] font-medium transition-colors",
                homeAdvancerSelected
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground hover:bg-muted/80"
              )}
            >{homeLabel}</button>
            <button
              type="button"
              onClick={() => onAdvancerSelect?.("away")}
              className={cn(
                "rounded px-1.5 py-0.5 text-[9px] font-medium transition-colors",
                awayAdvancerSelected
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground hover:bg-muted/80"
              )}
            >{awayLabel}</button>
          </div>
        )}
        <button
          type="button"
          onClick={() => setEditing(false)}
          className="border-t py-0.5 text-[9px] text-muted-foreground hover:text-foreground transition-colors"
        >Done</button>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "flex flex-col rounded-md border bg-card shadow-sm transition-all",
        compact ? "min-w-[100px]" : "min-w-[120px]",
        showInteractive && "cursor-pointer hover:border-primary/40 hover:shadow-md",
        disabled && "opacity-50"
      )}
      onClick={showInteractive ? () => setEditing(true) : undefined}
    >
      <div className={cn(
        "flex items-center gap-1.5 px-1.5 border-b",
        compact ? "py-0.5" : "py-1",
        hasScore && winningSide === "home" && "bg-primary/5"
      )}>
        <span className={cn(
          "flex-1 truncate font-medium",
          compact ? "text-[10px]" : "text-[11px]",
          hasScore && winningSide === "home" ? "text-primary font-bold" : "text-foreground"
        )}>{homeLabel}</span>
        <span className={cn(
          "font-mono font-bold tabular-nums",
          compact ? "text-[10px]" : "text-xs",
          hasScore ? "" : "text-muted-foreground"
        )}>
          {hasScore ? homeScore : "–"}
        </span>
      </div>
      <div className={cn(
        "flex items-center gap-1.5 px-1.5",
        compact ? "py-0.5" : "py-1",
        hasScore && winningSide === "away" && "bg-primary/5"
      )}>
        <span className={cn(
          "flex-1 truncate font-medium",
          compact ? "text-[10px]" : "text-[11px]",
          hasScore && winningSide === "away" ? "text-primary font-bold" : "text-foreground"
        )}>{awayLabel}</span>
        <span className={cn(
          "font-mono font-bold tabular-nums",
          compact ? "text-[10px]" : "text-xs",
          hasScore ? "" : "text-muted-foreground"
        )}>
          {hasScore ? awayScore : "–"}
        </span>
      </div>
      {hasScore && homePenaltyScore != null && awayPenaltyScore != null && (
        <div className="border-t px-1.5 py-0.5 text-center text-[9px] text-muted-foreground">
          Pens: {homePenaltyScore}–{awayPenaltyScore}
        </div>
      )}
      {isDraw && hasScore && homeScore === awayScore && (homeAdvancerSelected || awayAdvancerSelected) && (
        <div className="border-t px-1.5 py-0.5 text-center text-[9px] text-amber-600 dark:text-amber-400">
          {homeAdvancerSelected ? homeLabel : awayLabel} advances
        </div>
      )}
      {isDraw && hasScore && homeScore === awayScore && !homeAdvancerSelected && !awayAdvancerSelected && !interactive && (
        <div className="border-t px-1.5 py-0.5 text-center text-[9px] text-amber-600 dark:text-amber-400">
          Draw — TBD
        </div>
      )}
      {pointsEarned !== undefined && pointsEarned > 0 && (
        <div className="border-t px-1.5 py-0.5 text-center text-[9px] font-semibold text-emerald-700 dark:text-emerald-400">
          +{pointsEarned} pts
        </div>
      )}
    </div>
  );
}
