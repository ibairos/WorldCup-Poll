"use client";

import { useActionState, useEffect, useRef } from "react";
import { Check } from "lucide-react";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { joinLeagueAction, type JoinLeagueState } from "@/app/[locale]/poll/leagues/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";

const initialState: JoinLeagueState = {
  error: null,
  fieldErrors: null,
  success: false,
};

interface JoinLeagueFormProps {
  leagueId: string;
  leagueName: string;
}

export function JoinLeagueForm({ leagueId, leagueName }: JoinLeagueFormProps) {
  const [state, formAction, pending] = useActionState(joinLeagueAction, initialState);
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

  const displayNameError = state?.fieldErrors?.displayName;
  const passwordError = state?.fieldErrors?.password;
  const generalError = state?.error && !state?.fieldErrors ? state.error : null;

  return (
    <form ref={formRef} action={formAction} className="space-y-3" noValidate>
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
          aria-invalid={!!displayNameError}
          aria-describedby={displayNameError ? `displayName-${leagueId}-error` : undefined}
        />
        {displayNameError && (
          <p id={`displayName-${leagueId}-error`} className="text-sm text-destructive">
            {te(displayNameError)}
          </p>
        )}
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`password-${leagueId}`}>{t("leaguePassword")}</Label>
        <PasswordInput
          id={`password-${leagueId}`}
          name="password"
          placeholder={t("leaguePasswordPlaceholder", { league: leagueName })}
          required
          minLength={8}
          maxLength={72}
          aria-invalid={!!passwordError}
          aria-describedby={passwordError ? `password-${leagueId}-error` : undefined}
        />
        {passwordError && (
          <p id={`password-${leagueId}-error`} className="text-sm text-destructive">
            {te(passwordError)}
          </p>
        )}
      </div>
      {generalError && (
        <p className="text-sm text-destructive">{te(generalError)}</p>
      )}
      <Button type="submit" size="sm" disabled={pending}>
        {pending ? t("joining") : t("joinLeagueButton")}
      </Button>
    </form>
  );
}
