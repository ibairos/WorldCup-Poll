"use client";

import { useActionState, useEffect, useRef } from "react";
import { Check } from "lucide-react";
import { toast } from "sonner";
import { joinLeagueAction } from "@/app/poll/leagues/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";

interface JoinLeagueFormProps {
  leagueId: string;
  leagueName: string;
}

export function JoinLeagueForm({ leagueId, leagueName }: JoinLeagueFormProps) {
  const [state, formAction, pending] = useActionState(joinLeagueAction, {
    error: null as string | null,
    success: false,
  });
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state?.success) {
      toast.success(`Joined ${leagueName}!`);
      formRef.current?.reset();
    }
  }, [state?.success, leagueName]);

  if (state?.success) {
    return (
      <div className="flex items-center gap-2 py-2 text-sm text-green-700 dark:text-green-400">
        <Check className="size-4" />
        <span>Joined successfully! Refreshing…</span>
      </div>
    );
  }

  return (
    <form ref={formRef} action={formAction} className="space-y-3">
      <input type="hidden" name="leagueId" value={leagueId} />
      <div className="space-y-1.5">
        <Label htmlFor={`displayName-${leagueId}`}>Display Name</Label>
        <Input
          id={`displayName-${leagueId}`}
          name="displayName"
          placeholder="Your name in this league"
          required
          minLength={2}
          maxLength={30}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`password-${leagueId}`}>League Password</Label>
        <PasswordInput
          id={`password-${leagueId}`}
          name="password"
          placeholder={`Password for ${leagueName}`}
          required
          minLength={8}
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
