"use client";

import { useActionState, useEffect, useRef } from "react";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { createLeagueAction, type CreateLeagueState } from "@/app/[locale]/poll/leagues/actions";
import { useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";

const initialState: CreateLeagueState = {
  error: null,
  fieldErrors: null,
  leagueId: null,
};

interface CreateLeagueFormProps {
  redirectOnSuccess?: boolean;
}

export function CreateLeagueForm({ redirectOnSuccess = true }: CreateLeagueFormProps) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState(createLeagueAction, initialState);
  const formRef = useRef<HTMLFormElement>(null);
  const t = useTranslations("admin");
  const te = useTranslations("errors");

  useEffect(() => {
    if (state?.leagueId) {
      formRef.current?.reset();
      toast.success(t("leagueCreated"));
      if (redirectOnSuccess) {
        router.push(`/poll/leagues/${state.leagueId}`);
      }
    }
  }, [state?.leagueId, t, router, redirectOnSuccess]);

  const nameError = state?.fieldErrors?.name;
  const displayNameError = state?.fieldErrors?.displayName;
  const passwordError = state?.fieldErrors?.password;
  const generalError = state?.error && !state?.fieldErrors ? state.error : null;

  return (
    <form ref={formRef} action={formAction} className="space-y-4" noValidate>
      <div className="space-y-1.5">
        <Label htmlFor="leagueName">{t("leagueName")}</Label>
        <Input
          id="leagueName"
          name="name"
          placeholder={t("leagueNamePlaceholder")}
          required
          minLength={3}
          maxLength={50}
          aria-invalid={!!nameError}
          aria-describedby={nameError ? "leagueName-error" : undefined}
        />
        {nameError && (
          <p id="leagueName-error" className="text-sm text-destructive">
            {te(nameError)}
          </p>
        )}
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="displayName">{t("yourDisplayName")}</Label>
        <Input
          id="displayName"
          name="displayName"
          placeholder={t("displayNamePlaceholder")}
          required
          minLength={2}
          maxLength={30}
          aria-invalid={!!displayNameError}
          aria-describedby={displayNameError ? "displayName-error" : undefined}
        />
        {displayNameError && (
          <p id="displayName-error" className="text-sm text-destructive">
            {te(displayNameError)}
          </p>
        )}
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="leaguePassword">{t("leaguePassword")}</Label>
        <PasswordInput
          id="leaguePassword"
          name="password"
          placeholder={t("leaguePasswordPlaceholder")}
          required
          minLength={8}
          maxLength={72}
          aria-invalid={!!passwordError}
          aria-describedby={passwordError ? "leaguePassword-error" : undefined}
        />
        {passwordError && (
          <p id="leaguePassword-error" className="text-sm text-destructive">
            {te(passwordError)}
          </p>
        )}
      </div>
      {generalError && <p className="text-sm text-destructive">{te(generalError)}</p>}
      <Button type="submit" disabled={pending}>
        {pending ? t("creating") : t("createLeagueButton")}
      </Button>
    </form>
  );
}
