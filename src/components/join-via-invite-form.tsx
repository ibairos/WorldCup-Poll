"use client";

import { useActionState, useEffect } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { useRouter } from "@/i18n/navigation";
import { joinViaInviteAction } from "@/app/[locale]/poll/leagues/invite-actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface JoinViaInviteFormProps {
  token: string;
  leagueName: string;
}

export function JoinViaInviteForm({ token, leagueName }: JoinViaInviteFormProps) {
  const [state, formAction, pending] = useActionState(joinViaInviteAction, {
    error: null as string | null,
    success: false,
    leagueId: null as string | null,
  });
  const t = useTranslations("invite");
  const te = useTranslations("errors");
  const router = useRouter();

  useEffect(() => {
    if (state?.success && state.leagueId) {
      toast.success(t("joinedSuccess", { league: leagueName }));
      router.push(`/poll/leagues/${state.leagueId}`);
    }
  }, [state?.success, state?.leagueId, leagueName, t, router]);

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="token" value={token} />
      <div className="space-y-1.5">
        <Label htmlFor="displayName">{t("displayName")}</Label>
        <Input
          id="displayName"
          name="displayName"
          placeholder={t("displayNamePlaceholder")}
          required
          minLength={2}
          maxLength={30}
          autoFocus
        />
      </div>
      {state?.error && (
        <p className="text-sm text-destructive">{te(state.error)}</p>
      )}
      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? t("joining") : t("joinButton", { league: leagueName })}
      </Button>
    </form>
  );
}
