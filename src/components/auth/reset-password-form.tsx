"use client";

import { useActionState, useEffect } from "react";
import { toast } from "sonner";
import { useTranslations, useLocale } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { resetPasswordSchema } from "@/lib/validation/auth";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/components/ui/password-input";
import { Button } from "@/components/ui/button";

type ResetPasswordFormProps = {
  action: (
    prevState: { error?: string | null; success?: boolean },
    formData: FormData
  ) => Promise<{ error?: string | null; success?: boolean }>;
  token: string;
};

const initialState = { error: null as string | null, success: false };

export default function ResetPasswordForm({ action, token }: ResetPasswordFormProps) {
  const [state, formAction] = useActionState(action, initialState);
  const t = useTranslations("auth");
  const te = useTranslations("errors");
  const router = useRouter();
  const locale = useLocale();

  useEffect(() => {
    if (state.error) {
      toast.error(te(state.error));
    }
  }, [state.error, te]);

  useEffect(() => {
    if (state.success) {
      toast.success(t("resetSuccess"));
      const timeout = setTimeout(() => {
        router.push("/login");
      }, 1500);
      return () => clearTimeout(timeout);
    }
  }, [state.success, t, router, locale]);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    const formData = new FormData(event.currentTarget);
    const parsed = resetPasswordSchema.safeParse({
      password: formData.get("password"),
      confirmPassword: formData.get("confirmPassword"),
    });
    if (!parsed.success) {
      event.preventDefault();
      toast.error(t("signupValidationError"));
    }
  };

  return (
    <form
      action={formAction}
      onSubmit={handleSubmit}
      className="flex w-full flex-col gap-4"
    >
      <input type="hidden" name="token" value={token} />
      <div className="flex flex-col gap-2">
        <Label htmlFor="password">{t("newPassword")}</Label>
        <PasswordInput
          id="password"
          name="password"
          autoComplete="new-password"
          className="h-11"
          required
          minLength={8}
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="confirmPassword">{t("confirmPassword")}</Label>
        <PasswordInput
          id="confirmPassword"
          name="confirmPassword"
          autoComplete="new-password"
          className="h-11"
          required
          minLength={8}
        />
      </div>
      <Button type="submit" size="lg" className="h-11 w-full">
        {t("resetPasswordButton")}
      </Button>
    </form>
  );
}
