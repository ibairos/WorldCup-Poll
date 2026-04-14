import { redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Trophy } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Link } from "@/i18n/navigation";
import LoginForm from "@/components/auth/login-form";
import { loginAction } from "./actions";
import { auth } from "@/auth";

type LoginPageProps = {
  searchParams: Promise<{
    error?: string | string[];
  }>;
  params: Promise<{ locale: string }>;
};

export default async function LoginPage(props: LoginPageProps) {
  const { locale } = await props.params;
  setRequestLocale(locale);
  const session = await auth();
  if (session?.user?.id) {
    redirect("/poll");
  }
  const searchParams = await props.searchParams;
  const t = await getTranslations("auth");
  const tc = await getTranslations("common");

  return (
    <div className="gradient-hero field-pattern flex min-h-screen items-center justify-center px-6 py-16">
      <Card className="w-full max-w-md border-0 shadow-2xl">
        <CardHeader className="text-center">
          <div className="mx-auto mb-2 flex size-12 items-center justify-center rounded-full bg-primary/10">
            <Trophy className="size-6 text-primary" />
          </div>
          <CardTitle className="text-2xl">{t("welcomeBack")}</CardTitle>
          <CardDescription>{t("signInDescription")}</CardDescription>
        </CardHeader>
        <CardContent>
          <LoginForm action={loginAction} oauthError={searchParams?.error} />
          <p className="mt-6 text-center text-sm text-muted-foreground">
            {t("needAccount")}{" "}
            <Link className="font-medium text-primary hover:underline" href="/signup">
              {t("signUpLink")}
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
