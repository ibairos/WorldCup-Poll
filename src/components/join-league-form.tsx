"use client";

import { useActionState } from "react";
import { joinLeagueAction } from "@/app/poll/leagues/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface JoinLeagueFormProps {
  leagueId: string;
  leagueName: string;
}

export function JoinLeagueForm({ leagueId, leagueName }: JoinLeagueFormProps) {
  const [state, formAction, pending] = useActionState(joinLeagueAction, { error: null });

  return (
    <form action={formAction} className="space-y-3">
      <input type="hidden" name="leagueId" value={leagueId} />
      <div className="space-y-1.5">
        <Label htmlFor={`displayName-${leagueId}`}>Display Name</Label>
        <Input
          id={`displayName-${leagueId}`}
          name="displayName"
          placeholder="Your name in this league"
          required
          minLength={1}
          maxLength={50}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`password-${leagueId}`}>League Password</Label>
        <Input
          id={`password-${leagueId}`}
          name="password"
          type="password"
          placeholder={`Password for ${leagueName}`}
          required
        />
      </div>
      {state?.error && (
        <p className="text-sm text-destructive">{state.error}</p>
      )}
      <Button type="submit" size="sm" disabled={pending}>
        {pending ? "Joining…" : "Join League"}
      </Button>
    </form>
  );
}
