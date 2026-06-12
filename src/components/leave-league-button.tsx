"use client";

import { useState, useRef, useEffect } from "react";
import { useActionState } from "react";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { leaveLeagueAction } from "@/app/[locale]/poll/leagues/actions";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

interface LeaveLeagueButtonProps {
  leagueId: string;
  leagueName?: string;
  isLocked?: boolean;
  isLeagueAdmin?: boolean;
}

export function LeaveLeagueButton({
  leagueId,
  leagueName,
  isLocked = false,
  isLeagueAdmin = false,
}: LeaveLeagueButtonProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const hasRedirected = useRef(false);
  const [state, formAction, pending] = useActionState(leaveLeagueAction, { error: null, success: false });
  const t = useTranslations("leagues");
  const te = useTranslations("errors");
  const tc = useTranslations("common");

  useEffect(() => {
    if (state?.success && !pending && !hasRedirected.current) {
      hasRedirected.current = true;
      toast.success(t("leftSuccess", { league: leagueName ?? "" }));
      router.push("/poll/leagues");
    }
  }, [state, pending, leagueName, router, t]);

  const blocked = isLocked && !isLeagueAdmin;

  if (blocked) {
    return (
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                variant="destructive"
                size="sm"
                aria-disabled
                className="cursor-not-allowed opacity-50"
                onClick={(e) => e.preventDefault()}
              />
            }
          >
            {t("leaveLeague")}
          </TooltipTrigger>
          <TooltipContent>{t("leaveLockedTooltip")}</TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant="destructive" size="sm" />}>
        {t("leaveLeague")}
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("leaveLeagueTitle")}</DialogTitle>
          <DialogDescription>
            {t("leaveLeagueDescription", { league: leagueName ?? "" })}{" "}
            <strong className="text-destructive">{t("leaveLeagueWarning")}</strong>
          </DialogDescription>
        </DialogHeader>
        {state?.error && (
          <p className="text-sm text-destructive">{te(state.error)}</p>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            {tc("cancel")}
          </Button>
          <form action={formAction}>
            <input type="hidden" name="leagueId" value={leagueId} />
            <Button type="submit" variant="destructive" disabled={pending}>
              {pending ? t("leaving") : t("leaveLeague")}
            </Button>
          </form>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
