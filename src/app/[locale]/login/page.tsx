import { redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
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

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-6 py-16">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle className="text-2xl">{t("welcomeBack")}</CardTitle>
          <CardDescription>
            {t("signInDescription")}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <LoginForm action={loginAction} oauthError={searchParams?.error} />
          <p className="mt-6 text-center text-sm text-muted-foreground">
            {t("needAccount")}{" "}
            <Link className="font-medium text-foreground hover:underline" href="/signup">
              {t("signUpLink")}
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
