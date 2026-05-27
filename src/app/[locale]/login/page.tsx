import type { Metadata } from "next";
import Image from "next/image";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ThemeToggle } from "@/components/theme-toggle";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Link, redirect } from "@/i18n/navigation";
import LoginForm from "@/components/auth/login-form";
import { loginAction } from "./actions";
import { auth } from "@/auth";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

type LoginPageProps = {
  searchParams: Promise<{
    error?: string | string[];
    callbackUrl?: string;
  }>;
  params: Promise<{ locale: string }>;
};

export default async function LoginPage(props: LoginPageProps) {
  const { locale } = await props.params;
  setRequestLocale(locale);
  const searchParams = await props.searchParams;
  const session = await auth();
  if (session?.user?.id) {
    const callbackUrl = searchParams?.callbackUrl;
    if (callbackUrl && callbackUrl.startsWith("/")) {
      redirect({ href: callbackUrl, locale });
    }
    redirect({ href: "/poll", locale });
  }
  const t = await getTranslations("auth");

  const signupHref = searchParams?.callbackUrl
    ? `/signup?callbackUrl=${encodeURIComponent(searchParams.callbackUrl)}`
    : "/signup";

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
          <CardTitle className="text-2xl">{t("welcomeBack")}</CardTitle>
          <CardDescription>{t("signInDescription")}</CardDescription>
        </CardHeader>
        <CardContent>
          <LoginForm action={loginAction} oauthError={searchParams?.error} callbackUrl={searchParams?.callbackUrl} />
          <p className="mt-6 text-center text-sm text-muted-foreground">
            {t("needAccount")}{" "}
            <Link className="font-medium text-primary hover:underline" href={signupHref}>
              {t("signUpLink")}
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
