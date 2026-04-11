"use client";

import { useActionState, useEffect, useRef } from "react";
import { toast } from "sonner";
import { createLeagueAction } from "@/app/poll/leagues/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";

export function CreateLeagueForm() {
  const [state, formAction, pending] = useActionState(createLeagueAction, { error: null as string | null, leagueId: null as string | null });
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state?.leagueId) {
      formRef.current?.reset();
      toast.success("League created successfully!");
    }
  }, [state?.leagueId]);

  return (
    <form ref={formRef} action={formAction} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="leagueName">League Name</Label>
        <Input
          id="leagueName"
          name="name"
          placeholder="e.g. Office Pool 2026"
          required
          minLength={1}
          maxLength={100}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="displayName">Your Display Name</Label>
        <Input
          id="displayName"
          name="displayName"
          placeholder="How others will see you in this league"
          required
          minLength={2}
          maxLength={30}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="leaguePassword">League Password</Label>
        <PasswordInput
          id="leaguePassword"
          name="password"
          placeholder="Password members will use to join"
          required
          minLength={4}
        />
      </div>
      {state?.error && (
        <p className="text-sm text-destructive">{state.error}</p>
      )}
      <Button type="submit" disabled={pending}>
        {pending ? "Creating…" : "Create League"}
      </Button>
    </form>
  );
}
