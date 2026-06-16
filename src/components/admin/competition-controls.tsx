"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { Lock, Unlock, RefreshCw, Loader2, KeyRound, KeySquare } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  lockPredictionsAction,
  unlockPredictionsAction,
  rescoreCompetitionAction,
  openKnockoutReentryAction,
  closeKnockoutReentryAction,
} from "@/app/[locale]/poll/admin/actions";

interface CompetitionControlsProps {
  competitionId: string;
  competitionName: string;
  isLocked: boolean;
  isKnockoutReentryOpen: boolean;
}

export function CompetitionControls({
  competitionId,
  competitionName,
  isLocked,
  isKnockoutReentryOpen,
}: CompetitionControlsProps) {
  const [isPending, startTransition] = useTransition();
  const t = useTranslations("admin");
  const te = useTranslations("errors");

  function handleLock() {
    startTransition(async () => {
      const result = await lockPredictionsAction({ competitionId });
      if (result.error) toast.error(te(result.error));
      else toast.success(t("predictionsLocked"));
    });
  }

  function handleUnlock() {
    startTransition(async () => {
      const result = await unlockPredictionsAction({ competitionId });
      if (result.error) toast.error(te(result.error));
      else toast.success(t("predictionsUnlocked"));
    });
  }

  function handleOpenReentry() {
    startTransition(async () => {
      const result = await openKnockoutReentryAction({ competitionId });
      if (result.error) toast.error(te(result.error));
      else toast.success(t("knockoutReentryOpened"));
    });
  }

  function handleCloseReentry() {
    startTransition(async () => {
      const result = await closeKnockoutReentryAction({ competitionId });
      if (result.error) toast.error(te(result.error));
      else toast.success(t("knockoutReentryClosed"));
    });
  }

  function handleRescore() {
    startTransition(async () => {
      const result = await rescoreCompetitionAction({ competitionId });
      if (result.error) {
        toast.error(te(result.error));
      } else if (result.result) {
        toast.success(
          t("rescoreComplete", {
            match: result.result.matchPredictionsUpdated,
            group: result.result.groupPositionUpdated,
            advancement: result.result.advancementUpdated,
            totals: result.result.totalsUpdated,
          })
        );
      }
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-sm font-medium">{competitionName}</span>
        <Badge variant={isLocked ? "destructive" : "secondary"}>
          {isLocked ? t("locked") : t("open")}
        </Badge>
        {isKnockoutReentryOpen && (
          <Badge variant="outline" className="border-amber-400 text-amber-600">
            {t("knockoutReentryOpen")}
          </Badge>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        {isLocked ? (
          <Button variant="outline" onClick={handleUnlock} disabled={isPending}>
            {isPending ? <Loader2 className="mr-2 size-4 animate-spin" /> : <Unlock className="mr-2 size-4" />}
            {t("unlockPredictions")}
          </Button>
        ) : (
          <Button variant="destructive" onClick={handleLock} disabled={isPending}>
            {isPending ? <Loader2 className="mr-2 size-4 animate-spin" /> : <Lock className="mr-2 size-4" />}
            {t("lockPredictions")}
          </Button>
        )}

        <Button variant="outline" onClick={handleRescore} disabled={isPending}>
          {isPending ? <Loader2 className="mr-2 size-4 animate-spin" /> : <RefreshCw className="mr-2 size-4" />}
          {t("fullRescore")}
        </Button>
      </div>

      {/* Knockout-only re-entry window (for the bracket-wiring correction). */}
      <div className="space-y-2 rounded-lg border border-dashed border-amber-300 p-3">
        <p className="text-xs text-muted-foreground">{t("knockoutReentryDescription")}</p>
        <div className="flex flex-wrap gap-2">
          {isKnockoutReentryOpen ? (
            <Button variant="outline" onClick={handleCloseReentry} disabled={isPending}>
              {isPending ? <Loader2 className="mr-2 size-4 animate-spin" /> : <KeySquare className="mr-2 size-4" />}
              {t("closeKnockoutReentry")}
            </Button>
          ) : (
            <Button variant="outline" onClick={handleOpenReentry} disabled={isPending || !isLocked}>
              {isPending ? <Loader2 className="mr-2 size-4 animate-spin" /> : <KeyRound className="mr-2 size-4" />}
              {t("openKnockoutReentry")}
            </Button>
          )}
        </div>
        {!isLocked && !isKnockoutReentryOpen && (
          <p className="text-xs text-muted-foreground italic">{t("knockoutReentryRequiresLock")}</p>
        )}
      </div>
    </div>
  );
}
