"use client";

import { useActionState, useEffect, useRef } from "react";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { createLeagueAction } from "@/app/[locale]/poll/leagues/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";

export function CreateLeagueForm() {
  const [state, formAction, pending] = useActionState(createLeagueAction, { error: null as string | null, leagueId: null as string | null });
  const formRef = useRef<HTMLFormElement>(null);
  const t = useTranslations("admin");
  const te = useTranslations("errors");

  useEffect(() => {
    if (state?.leagueId) {
      formRef.current?.reset();
      toast.success(t("leagueCreated"));
    }
  }, [state?.leagueId, t]);

  return (
    <form ref={formRef} action={formAction} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="leagueName">{t("leagueName")}</Label>
        <Input id="leagueName" name="name" placeholder={t("leagueNamePlaceholder")} required minLength={1} maxLength={100} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="displayName">{t("yourDisplayName")}</Label>
        <Input id="displayName" name="displayName" placeholder={t("displayNamePlaceholder")} required minLength={2} maxLength={30} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="leaguePassword">{t("leaguePassword")}</Label>
        <PasswordInput id="leaguePassword" name="password" placeholder={t("leaguePasswordPlaceholder")} required minLength={4} />
      </div>
      {state?.error && <p className="text-sm text-destructive">{te(state.error)}</p>}
      <Button type="submit" disabled={pending}>
        {pending ? t("creating") : t("createLeagueButton")}
      </Button>
    </form>
  );
}
