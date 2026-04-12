"use client";

import { useState, useRef, useEffect } from "react";
import { useActionState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { leaveLeagueAction } from "@/app/poll/leagues/actions";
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

interface LeaveLeagueButtonProps {
  leagueId: string;
  leagueName?: string;
}

export function LeaveLeagueButton({ leagueId, leagueName }: LeaveLeagueButtonProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const hasRedirected = useRef(false);
  const [state, formAction, pending] = useActionState(leaveLeagueAction, { error: null });

  useEffect(() => {
    if (state && !state.error && !pending && !hasRedirected.current) {
      hasRedirected.current = true;
      toast.success(`Left ${leagueName ?? "the league"}.`);
      router.push("/poll/leagues");
    }
  }, [state, pending, leagueName, router]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant="destructive" size="sm" />}>
        Leave League
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Leave league?</DialogTitle>
          <DialogDescription>
            Are you sure you want to leave {leagueName ?? "this league"}?{" "}
            <strong className="text-destructive">All your predictions for this league will be permanently deleted.</strong>
          </DialogDescription>
        </DialogHeader>
        {state?.error && (
          <p className="text-sm text-destructive">{state.error}</p>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <form action={formAction}>
            <input type="hidden" name="leagueId" value={leagueId} />
            <Button type="submit" variant="destructive" disabled={pending}>
              {pending ? "Leaving…" : "Leave League"}
            </Button>
          </form>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
