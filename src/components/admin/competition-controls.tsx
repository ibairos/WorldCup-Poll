"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { Lock, Unlock, RefreshCw, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { lockPredictionsAction, unlockPredictionsAction, rescoreCompetitionAction } from "@/app/poll/admin/actions";

interface CompetitionControlsProps {
  competitionId: string;
  competitionName: string;
  isLocked: boolean;
}

export function CompetitionControls({
  competitionId,
  competitionName,
  isLocked,
}: CompetitionControlsProps) {
  const [isPending, startTransition] = useTransition();

  function handleLock() {
    startTransition(async () => {
      const result = await lockPredictionsAction({ competitionId });
      if (result.error) toast.error(result.error);
      else toast.success("Predictions locked.");
    });
  }

  function handleUnlock() {
    startTransition(async () => {
      const result = await unlockPredictionsAction({ competitionId });
      if (result.error) toast.error(result.error);
      else toast.success("Predictions unlocked.");
    });
  }

  function handleRescore() {
    startTransition(async () => {
      const result = await rescoreCompetitionAction({ competitionId });
      if (result.error) {
        toast.error(result.error);
      } else if (result.result) {
        toast.success(
          `Rescore complete: ${result.result.matchPredictionsUpdated} match, ` +
          `${result.result.groupPositionUpdated} group, ` +
          `${result.result.advancementUpdated} advancement, ` +
          `${result.result.totalsUpdated} totals updated.`
        );
      }
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <span className="text-sm font-medium">{competitionName}</span>
        <Badge variant={isLocked ? "destructive" : "secondary"}>
          {isLocked ? "Locked" : "Open"}
        </Badge>
      </div>

      <div className="flex flex-wrap gap-2">
        {isLocked ? (
          <Button variant="outline" onClick={handleUnlock} disabled={isPending}>
            {isPending ? <Loader2 className="mr-2 size-4 animate-spin" /> : <Unlock className="mr-2 size-4" />}
            Unlock Predictions
          </Button>
        ) : (
          <Button variant="destructive" onClick={handleLock} disabled={isPending}>
            {isPending ? <Loader2 className="mr-2 size-4 animate-spin" /> : <Lock className="mr-2 size-4" />}
            Lock Predictions
          </Button>
        )}

        <Button variant="outline" onClick={handleRescore} disabled={isPending}>
          {isPending ? <Loader2 className="mr-2 size-4 animate-spin" /> : <RefreshCw className="mr-2 size-4" />}
          Full Rescore
        </Button>
      </div>
    </div>
  );
}
