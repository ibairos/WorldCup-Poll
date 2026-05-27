import type { Metadata } from "next";
import Image from "next/image";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ThemeToggle } from "@/components/theme-toggle";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Link, redirect } from "@/i18n/navigation";
import SignupForm from "@/components/auth/signup-form";
import { signupAction } from "./actions";
import { auth } from "@/auth";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

type SignupPageProps = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ callbackUrl?: string }>;
};

export default async function SignupPage(props: SignupPageProps) {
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

  const loginHref = searchParams?.callbackUrl
    ? `/login?callbackUrl=${encodeURIComponent(searchParams.callbackUrl)}`
    : "/login";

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
          <CardTitle className="text-2xl">{t("createAccount")}</CardTitle>
          <CardDescription>{t("joinDescription")}</CardDescription>
        </CardHeader>
        <CardContent>
          <SignupForm action={signupAction} callbackUrl={searchParams?.callbackUrl} />
          <p className="mt-6 text-center text-sm text-muted-foreground">
            {t("alreadyHaveAccount")}{" "}
            <Link className="font-medium text-primary hover:underline" href={loginHref}>
              {t("signInLink")}
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
