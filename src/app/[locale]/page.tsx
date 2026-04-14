import { redirect } from "next/navigation";
import { Trophy } from "lucide-react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { auth } from "@/auth";
import { Link } from "@/i18n/navigation";

export default async function Home({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const session = await auth();
  if (session) {
    redirect("/poll");
  }
  const t = await getTranslations("home");
  const tc = await getTranslations("common");

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-6">
      <div className="flex max-w-md flex-col items-center gap-6 text-center">
        <div className="flex items-center gap-3">
          <Trophy className="size-10 text-primary" />
          <h1 className="text-4xl font-bold tracking-tight">{tc("appName")}</h1>
        </div>
        <p className="text-lg text-muted-foreground">
          {t("description")}
        </p>
        <div className="flex gap-3">
          <Link
            href={session ? "/poll" : "/login"}
            className={cn(buttonVariants({ size: "lg" }))}
          >
            {session ? t("enterPoll") : t("getStarted")}
          </Link>
          {!session && (
            <Link
              href="/signup"
              className={cn(buttonVariants({ variant: "outline", size: "lg" }))}
            >
              {t("signUp")}
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
