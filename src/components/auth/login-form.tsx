"use client";

import { useActionState, useEffect } from "react";
import { signIn } from "next-auth/react";
import { toast } from "sonner";
import { useTranslations, useLocale } from "next-intl";
import { routing } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import { loginSchema } from "@/lib/validation/auth";
import { Label } from "@/components/ui/label";

import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Button } from "@/components/ui/button";

type LoginFormProps = {
  action: (
    prevState: { error?: string | null },
    formData: FormData
  ) => Promise<{ error?: string | null }>;
  oauthError?: string | string[];
  callbackUrl?: string;
};

const initialState = { error: null as string | null };

export default function LoginForm({ action, oauthError, callbackUrl }: LoginFormProps) {
  const [state, formAction] = useActionState(action, initialState);
  const t = useTranslations("auth");
  const te = useTranslations("errors");
  const locale = useLocale();
  const prefix = locale === routing.defaultLocale ? "" : `/${locale}`;
  const googleRedirect = callbackUrl ? `${prefix}${callbackUrl}` : `${prefix}/poll`;

  useEffect(() => {
    if (state.error) {
      toast.error(te(state.error));
    }
  }, [state.error, te]);

  useEffect(() => {
    if (!oauthError) {
      return;
    }
    const error = Array.isArray(oauthError) ? oauthError[0] : oauthError;
    if (error === "google_not_verified") {
      toast.error(t("googleNotVerified"));
      return;
    }
    if (error === "CredentialsSignin") {
      toast.error(t("invalidCredentials"));
      return;
    }
    if (error === "OAuthAccountNotLinked" || error === "oauth_not_linked") {
      toast.error(t("oauthNotLinked"));
      return;
    }
    toast.error(t("authFailed"));
  }, [oauthError, t]);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    const formData = new FormData(event.currentTarget);
    const parsed = loginSchema.safeParse({
      email: formData.get("email"),
      password: formData.get("password"),
    });
    if (!parsed.success) {
      event.preventDefault();
      toast.error(t("validationError"));
    }
  };

  return (
    <form
      action={formAction}
      onSubmit={handleSubmit}
      className="flex w-full flex-col gap-4"
    >
      {callbackUrl && <input type="hidden" name="callbackUrl" value={callbackUrl} />}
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
      <div className="flex flex-col gap-2">
        <Label htmlFor="password">{t("password")}</Label>
        <PasswordInput
          id="password"
          name="password"
          autoComplete="current-password"
          className="h-11"
          required
        />
        <Link
          href="/forgot-password"
          className="self-end text-sm font-medium text-primary hover:underline"
        >
          {t("forgotPassword")}
        </Link>
      </div>
      <Button type="submit" size="lg" className="h-11 w-full">
        {t("signIn")}
      </Button>

      <Button
        type="button"
        variant="outline"
        size="lg"
        className="h-11 w-full"
        onClick={() => signIn("google", { redirectTo: googleRedirect })}
      >
        {t("continueWithGoogle")}
      </Button>
    </form>
  );
}
