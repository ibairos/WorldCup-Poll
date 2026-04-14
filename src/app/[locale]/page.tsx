import { redirect } from "next/navigation";
import { Trophy, Star } from "lucide-react";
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
    <div className="gradient-hero field-pattern flex min-h-screen flex-col items-center justify-center px-6">
      <div className="flex max-w-lg flex-col items-center gap-8 text-center">
        <div className="relative">
          <div className="flex size-24 items-center justify-center rounded-full bg-gold/10 ring-2 ring-gold/30">
            <Trophy className="size-12 text-gold" />
          </div>
          <div className="absolute -right-1 -top-1 flex size-7 items-center justify-center rounded-full bg-gold text-gold-foreground">
            <Star className="size-4" fill="currentColor" />
          </div>
        </div>

        <div className="flex flex-col gap-3">
          <h1 className="text-4xl font-extrabold tracking-tight text-white sm:text-5xl">
            {tc("appName")}
          </h1>
          <div className="mx-auto h-1 w-16 rounded-full gradient-gold" />
        </div>

        <p className="text-lg leading-relaxed text-white/75">
          {t("description")}
        </p>

        <div className="flex gap-3">
          <Link
            href={session ? "/poll" : "/login"}
            className={cn(
              buttonVariants({ size: "lg" }),
              "h-12 gap-2 bg-gold px-8 text-gold-foreground font-semibold hover:bg-gold/90 shadow-lg"
            )}
          >
            <Trophy className="size-4" />
            {session ? t("enterPoll") : t("getStarted")}
          </Link>
          {!session && (
            <Link
              href="/signup"
              className={cn(
                buttonVariants({ variant: "outline", size: "lg" }),
                "h-12 border-white/25 bg-white/10 px-8 text-white hover:bg-white/20 hover:text-white backdrop-blur-sm"
              )}
            >
              {t("signUp")}
            </Link>
          )}
        </div>

        <p className="text-sm text-white/40">
          FIFA World Cup 2026™ · USA · Mexico · Canada
        </p>
      </div>
    </div>
  );
}
