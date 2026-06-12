"use client";

import { useActionState, useEffect } from "react";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { forgotPasswordSchema } from "@/lib/validation/auth";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

type ForgotPasswordFormProps = {
  action: (
    prevState: { error?: string | null; success?: boolean },
    formData: FormData
  ) => Promise<{ error?: string | null; success?: boolean }>;
};

const initialState = { error: null as string | null, success: false };

export default function ForgotPasswordForm({ action }: ForgotPasswordFormProps) {
  const [state, formAction] = useActionState(action, initialState);
  const t = useTranslations("auth");
  const te = useTranslations("errors");

  useEffect(() => {
    if (state.error) {
      toast.error(te(state.error));
    }
  }, [state.error, te]);

  useEffect(() => {
    if (state.success) {
      toast.success(t("resetRequestSent"));
    }
  }, [state.success, t]);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    const formData = new FormData(event.currentTarget);
    const parsed = forgotPasswordSchema.safeParse({
      email: formData.get("email"),
    });
    if (!parsed.success) {
      event.preventDefault();
      toast.error(t("validationError"));
    }
  };

  if (state.success) {
    return (
      <p className="text-center text-sm text-muted-foreground">
        {t("resetRequestSentDescription")}
      </p>
    );
  }

  return (
    <form
      action={formAction}
      onSubmit={handleSubmit}
      className="flex w-full flex-col gap-4"
    >
      <div className="flex flex-col gap-2">
        <Label htmlFor="email">{t("email")}</Label>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          className="h-11"
          required
        />
      </div>
      <Button type="submit" size="lg" className="h-11 w-full">
        {t("sendResetLink")}
      </Button>
    </form>
  );
}
