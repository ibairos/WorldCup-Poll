"use client";

import { useActionState } from "react";
import { leaveLeagueAction } from "@/app/poll/leagues/actions";
import { Button } from "@/components/ui/button";

interface LeaveLeagueButtonProps {
  leagueId: string;
}

export function LeaveLeagueButton({ leagueId }: LeaveLeagueButtonProps) {
  const [state, formAction, pending] = useActionState(leaveLeagueAction, { error: null });

  return (
    <form action={formAction}>
      <input type="hidden" name="leagueId" value={leagueId} />
      {state?.error && (
        <p className="mb-1 text-sm text-destructive">{state.error}</p>
      )}
      <Button type="submit" variant="destructive" size="sm" disabled={pending}>
        {pending ? "Leaving…" : "Leave League"}
      </Button>
    </form>
  );
}
