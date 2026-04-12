"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { enterMatchResultAction } from "@/app/poll/admin/actions";

interface MatchOption {
  id: string;
  matchNumber: number;
  stage: string;
  group: string | null;
  datetime: string;
  homeLabel: string;
  awayLabel: string;
  homeScore: number | null;
  awayScore: number | null;
  hasTeams: boolean;
  hasResult: boolean;
}

interface EnterResultFormProps {
  matches: MatchOption[];
}

export function EnterResultForm({ matches }: EnterResultFormProps) {
  const router = useRouter();
  const [selectedMatchId, setSelectedMatchId] = useState("");
  const [homeScore, setHomeScore] = useState(0);
  const [awayScore, setAwayScore] = useState(0);
  const [homePenalty, setHomePenalty] = useState<number | undefined>(undefined);
  const [awayPenalty, setAwayPenalty] = useState<number | undefined>(undefined);
  const [isPending, startTransition] = useTransition();

  const selectedMatch = matches.find((m) => m.id === selectedMatchId);
  const isKnockout = selectedMatch && selectedMatch.stage !== "GROUP";

  function handleSubmit() {
    if (!selectedMatchId) return;

    startTransition(async () => {
      const result = await enterMatchResultAction({
        matchId: selectedMatchId,
        homeScore,
        awayScore,
        homePenaltyScore: isKnockout ? homePenalty : undefined,
        awayPenaltyScore: isKnockout ? awayPenalty : undefined,
      });

      if (result.error) {
        toast.error(result.error);
      } else {
        toast.success("Match result saved and scores updated.");
        setSelectedMatchId("");
        setHomeScore(0);
        setAwayScore(0);
        setHomePenalty(undefined);
        setAwayPenalty(undefined);
        router.refresh();
      }
    });
  }

  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="matchSelect">Select Match</Label>
        <NativeSelect
          id="matchSelect"
          value={selectedMatchId}
          onChange={(e) => {
            setSelectedMatchId(e.target.value);
            const match = matches.find((m) => m.id === e.target.value);
            if (match?.homeScore !== null && match?.homeScore !== undefined) setHomeScore(match.homeScore);
            else setHomeScore(0);
            if (match?.awayScore !== null && match?.awayScore !== undefined) setAwayScore(match.awayScore);
            else setAwayScore(0);
          }}
        >
          <option value="">Choose a match...</option>
          <optgroup label="Needs Result">
            {matches.filter((m) => !m.hasResult).map((m) => {
              const date = new Date(m.datetime).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Europe/Madrid" });
              return (
                <option key={m.id} value={m.id} disabled={!m.hasTeams}>
                  {date} · #{m.matchNumber} ({m.stage}{m.group ? ` ${m.group}` : ""}) — {m.homeLabel} vs {m.awayLabel}
                  {!m.hasTeams ? " [Teams not assigned]" : ""}
                </option>
              );
            })}
          </optgroup>
          <optgroup label="✓ Completed">
            {matches.filter((m) => m.hasResult).map((m) => {
              const date = new Date(m.datetime).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Europe/Madrid" });
              return (
                <option key={m.id} value={m.id}>
                  {date} · #{m.matchNumber} ({m.stage}{m.group ? ` ${m.group}` : ""}) — {m.homeLabel} {m.homeScore}-{m.awayScore} {m.awayLabel}
                </option>
              );
            })}
          </optgroup>
        </NativeSelect>
      </div>

      {selectedMatch && (
        <>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>{selectedMatch.homeLabel} Score</Label>
              <Input
                type="number"
                min={0}
                value={homeScore}
                onChange={(e) => setHomeScore(Math.max(0, parseInt(e.target.value) || 0))}
              />
            </div>
            <div className="space-y-1.5">
              <Label>{selectedMatch.awayLabel} Score</Label>
              <Input
                type="number"
                min={0}
                value={awayScore}
                onChange={(e) => setAwayScore(Math.max(0, parseInt(e.target.value) || 0))}
              />
            </div>
          </div>

          {isKnockout && (
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Penalty Score (optional)</Label>
                <Input
                  type="number"
                  min={0}
                  value={homePenalty ?? ""}
                  placeholder="—"
                  onChange={(e) => setHomePenalty(e.target.value ? parseInt(e.target.value) || 0 : undefined)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Penalty Score (optional)</Label>
                <Input
                  type="number"
                  min={0}
                  value={awayPenalty ?? ""}
                  placeholder="—"
                  onChange={(e) => setAwayPenalty(e.target.value ? parseInt(e.target.value) || 0 : undefined)}
                />
              </div>
            </div>
          )}

          <Button onClick={handleSubmit} disabled={isPending}>
            {isPending ? (
              <>
                <Loader2 className="mr-2 size-4 animate-spin" />
                Saving…
              </>
            ) : (
              "Save Result"
            )}
          </Button>
        </>
      )}
    </div>
  );
}
