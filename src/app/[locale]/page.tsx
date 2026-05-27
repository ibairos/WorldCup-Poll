import Image from "next/image";
import { Trophy } from "lucide-react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ThemeToggle } from "@/components/theme-toggle";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { auth } from "@/auth";
import { Link, redirect } from "@/i18n/navigation";
import { getSiteUrl } from "@/lib/site-config";

export default async function Home({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const session = await auth();
  if (session) {
    redirect({ href: "/poll", locale });
  }
  const t = await getTranslations("home");
  const tc = await getTranslations("common");
  const tm = await getTranslations("metadata");
  const siteUrl = getSiteUrl();

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${siteUrl}/#website`,
        name: tm("title"),
        url: siteUrl,
        description: tm("description"),
        inLanguage: locale,
      },
      {
        "@type": "Organization",
        "@id": `${siteUrl}/#organization`,
        name: tm("title"),
        url: siteUrl,
        logo: `${siteUrl}/logo-256.png`,
      },
    ],
  };

  return (
    <div className="gradient-hero field-pattern relative flex min-h-screen flex-col items-center justify-center px-6">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <div className="absolute right-4 top-4">
        <ThemeToggle />
      </div>
      <div className="flex max-w-lg flex-col items-center gap-8 text-center">
        <Image
          src="/logo-256.png"
          alt={`${tc("appName")} logo`}
          width={128}
          height={128}
          priority
          className="drop-shadow-2xl"
        />

        <div className="flex flex-col gap-3">
          <h1 className="text-4xl font-extrabold tracking-tight text-foreground dark:text-white sm:text-5xl">
            {tc("appName")}
          </h1>
          <div className="mx-auto h-1 w-16 rounded-full gradient-gold" />
        </div>

        <p className="text-lg leading-relaxed text-foreground/75 dark:text-white/75">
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
                "h-12 border-foreground/25 bg-foreground/10 px-8 text-foreground hover:bg-foreground/20 hover:text-foreground dark:border-white/25 dark:bg-white/10 dark:text-white dark:hover:bg-white/20 dark:hover:text-white backdrop-blur-sm"
              )}
            >
              {t("signUp")}
            </Link>
          )}
        </div>

        <p className="text-sm text-foreground/40 dark:text-white/40">
          {t("tagline")}
        </p>
      </div>
    </div>
  );
}
