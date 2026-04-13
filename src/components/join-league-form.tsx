"use client";

import { useActionState, useEffect, useRef } from "react";
import { Check } from "lucide-react";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { joinLeagueAction } from "@/app/[locale]/poll/leagues/actions";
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
  const t = useTranslations("leagues");
  const te = useTranslations("errors");

  useEffect(() => {
    if (state?.success) {
      toast.success(t("joinedSuccess", { league: leagueName }));
      formRef.current?.reset();
    }
  }, [state?.success, leagueName, t]);

  if (state?.success) {
    return (
      <div className="flex items-center gap-2 py-2 text-sm text-green-700 dark:text-green-400">
        <Check className="size-4" />
        <span>{t("joinedSuccessMessage")}</span>
      </div>
    );
  }

  return (
    <form ref={formRef} action={formAction} className="space-y-3">
      <input type="hidden" name="leagueId" value={leagueId} />
      <div className="space-y-1.5">
        <Label htmlFor={`displayName-${leagueId}`}>{t("displayName")}</Label>
        <Input
          id={`displayName-${leagueId}`}
          name="displayName"
          placeholder={t("displayNamePlaceholder")}
          required
          minLength={2}
          maxLength={30}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`password-${leagueId}`}>{t("leaguePassword")}</Label>
        <PasswordInput
          id={`password-${leagueId}`}
          name="password"
          placeholder={t("leaguePasswordPlaceholder", { league: leagueName })}
          required
          minLength={8}
        />
      </div>
      {state?.error && (
        <p className="text-sm text-destructive">{te(state.error)}</p>
      )}
      <Button type="submit" size="sm" disabled={pending}>
        {pending ? t("joining") : t("joinLeagueButton")}
      </Button>
    </form>
  );
}
