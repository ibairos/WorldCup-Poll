import type { Metadata } from "next";
import Image from "next/image";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ThemeToggle } from "@/components/theme-toggle";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Link } from "@/i18n/navigation";
import ResetPasswordForm from "@/components/auth/reset-password-form";
import { resetPasswordAction, isResetTokenValid } from "../actions";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

type ResetPasswordPageProps = {
  params: Promise<{ locale: string; token: string }>;
};

export default async function ResetPasswordPage(props: ResetPasswordPageProps) {
  const { locale, token } = await props.params;
  setRequestLocale(locale);
  const t = await getTranslations("auth");
  const valid = await isResetTokenValid(token);

  return (
    <div className="gradient-hero field-pattern relative flex min-h-screen items-center justify-center px-6 py-16">
      <div className="absolute right-4 top-4">
        <ThemeToggle />
      </div>
      <Card className="w-full max-w-md border-0 shadow-2xl">
        <CardHeader className="text-center">
          <Image
            src="/logo-48.png"
            alt=""
            width={48}
            height={48}
            className="mx-auto mb-2"
          />
          <CardTitle className="text-2xl">{t("resetPasswordTitle")}</CardTitle>
          <CardDescription>
            {valid ? t("resetPasswordDescription") : t("resetLinkInvalidDescription")}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {valid ? (
            <ResetPasswordForm action={resetPasswordAction} token={token} />
          ) : (
            <p className="text-center text-sm text-muted-foreground">
              {t("resetLinkInvalidHint")}
            </p>
          )}
          <p className="mt-6 text-center text-sm text-muted-foreground">
            {valid ? (
              <Link className="font-medium text-primary hover:underline" href="/login">
                {t("backToLogin")}
              </Link>
            ) : (
              <Link className="font-medium text-primary hover:underline" href="/forgot-password">
                {t("requestNewLink")}
              </Link>
            )}
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
