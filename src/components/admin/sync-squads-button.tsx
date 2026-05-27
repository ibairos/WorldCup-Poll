"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Loader2, RefreshCw, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { syncSquadsAction } from "@/app/[locale]/poll/admin/actions";
import type { SquadSyncResult } from "@/lib/sync/sync-squads";

export function SyncSquadsButton() {
  const t = useTranslations("admin");
  const te = useTranslations("errors");

  const [previewOpen, setPreviewOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [previewResult, setPreviewResult] = useState<SquadSyncResult | null>(null);
  const [isPreviewing, startPreview] = useTransition();
  const [isApplying, startApply] = useTransition();

  function handlePreview() {
    startPreview(async () => {
      const res = await syncSquadsAction({ dryRun: true });
      if (res.error || !res.result) {
        toast.error(res.error ? te(res.error) : "UNKNOWN_ERROR");
        return;
      }
      setPreviewResult(res.result);
      setPreviewOpen(true);
    });
  }

  function handleApply() {
    setConfirmOpen(false);
    startApply(async () => {
      const res = await syncSquadsAction({ dryRun: false });
      if (res.error || !res.result) {
        toast.error(res.error ? te(res.error) : "UNKNOWN_ERROR");
        return;
      }
      const { totals } = res.result;
      toast.success(
        t("syncSquadsApplied", {
          created: totals.created,
          updated: totals.updated,
          linked: totals.linked,
          deleted: totals.deleted,
        })
      );
      setPreviewOpen(false);
      setPreviewResult(null);
    });
  }

  const pending = isPreviewing || isApplying;

  return (
    <>
      <Button variant="outline" size="sm" onClick={handlePreview} disabled={pending} className="w-full">
        {isPreviewing ? (
          <Loader2 className="mr-2 size-4 animate-spin" />
        ) : (
          <RefreshCw className="mr-2 size-4" />
        )}
        {t("syncSquadsPreview")}
      </Button>

      {/* Preview dialog */}
      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent className="flex max-h-[85vh] flex-col gap-0 p-0 sm:max-w-lg">
          <DialogHeader className="border-b p-4">
            <DialogTitle>{t("syncSquadsTitle")}</DialogTitle>
            <DialogDescription>{t("syncSquadsPreviewDescription")}</DialogDescription>
          </DialogHeader>

          {previewResult && (
            <div className="flex-1 space-y-3 overflow-y-auto p-4">
              <div className="flex flex-wrap gap-2">
                <Badge variant="secondary">
                  {t("syncSquadsTotalCreated", { count: previewResult.totals.created })}
                </Badge>
                <Badge variant="secondary">
                  {t("syncSquadsTotalUpdated", { count: previewResult.totals.updated })}
                </Badge>
                <Badge variant="secondary">
                  {t("syncSquadsTotalLinked", { count: previewResult.totals.linked })}
                </Badge>
                <Badge variant={previewResult.totals.deleted > 0 ? "destructive" : "secondary"}>
                  {t("syncSquadsTotalDeleted", { count: previewResult.totals.deleted })}
                </Badge>
                <Badge variant="outline">
                  {t("syncSquadsTotalUnchanged", { count: previewResult.totals.unchanged })}
                </Badge>
              </div>

              {previewResult.errors.length > 0 && (
                <div className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive">
                  <div className="mb-1 flex items-center gap-1 font-medium">
                    <AlertTriangle className="size-3.5" />
                    {t("syncSquadsErrorsHeading", { count: previewResult.errors.length })}
                  </div>
                  <ul className="list-disc pl-4">
                    {previewResult.errors.slice(0, 5).map((e, i) => (
                      <li key={i}>{e}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="rounded border">
                <table className="w-full text-xs">
                  <thead className="sticky top-0 bg-muted/95 backdrop-blur text-muted-foreground">
                    <tr>
                      <th className="p-2 text-left">{t("syncSquadsColTeam")}</th>
                      <th className="p-2 text-right">{t("syncSquadsColApi")}</th>
                      <th className="p-2 text-right">{t("syncSquadsColDb")}</th>
                      <th className="p-2 text-right">+ / ~ / 🔗 / -</th>
                    </tr>
                  </thead>
                  <tbody>
                    {previewResult.teams
                      .slice()
                      .sort((a, b) => a.teamCode.localeCompare(b.teamCode))
                      .map((team) => (
                        <tr key={team.teamCode} className="border-t">
                          <td className="p-2 font-mono">{team.teamCode}</td>
                          <td className="p-2 text-right tabular-nums">{team.apiPlayerCount}</td>
                          <td className="p-2 text-right tabular-nums">{team.dbPlayerCount}</td>
                          <td className="p-2 text-right tabular-nums">
                            <span className="text-emerald-600 dark:text-emerald-400">+{team.created}</span>
                            {" / "}
                            <span className="text-amber-600 dark:text-amber-400">~{team.updated}</span>
                            {" / "}
                            <span className="text-sky-600 dark:text-sky-400">🔗{team.linked}</span>
                            {" / "}
                            <span className="text-red-600 dark:text-red-400">-{team.deleted}</span>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <DialogFooter className="m-0 shrink-0 rounded-b-xl border-t p-4">
            <Button variant="ghost" onClick={() => setPreviewOpen(false)} disabled={isApplying}>
              {t("syncSquadsCancel")}
            </Button>
            <Button onClick={() => setConfirmOpen(true)} disabled={isApplying || !previewResult}>
              {isApplying ? <Loader2 className="mr-2 size-4 animate-spin" /> : null}
              {t("syncSquadsApply")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Confirm dialog (only when there are deletions) */}
      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>{t("syncSquadsConfirmTitle")}</DialogTitle>
            <DialogDescription>
              {t("syncSquadsConfirmDescription", {
                created: previewResult?.totals.created ?? 0,
                updated: previewResult?.totals.updated ?? 0,
                linked: previewResult?.totals.linked ?? 0,
                deleted: previewResult?.totals.deleted ?? 0,
              })}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setConfirmOpen(false)}>
              {t("syncSquadsCancel")}
            </Button>
            <Button
              variant={(previewResult?.totals.deleted ?? 0) > 0 ? "destructive" : "default"}
              onClick={handleApply}
              disabled={isApplying}
            >
              {isApplying ? <Loader2 className="mr-2 size-4 animate-spin" /> : null}
              {t("syncSquadsConfirmApply")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
