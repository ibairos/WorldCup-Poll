import type { Metadata } from "next";
import { auth } from "@/auth";
import { redirect } from "@/i18n/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { getUserRoleAction } from "@/lib/auth-utils";
import { PollNav } from "@/components/poll-nav";
import { PollHeader } from "@/components/poll-header";
import { Link } from "@/i18n/navigation";
import { getCompetitionAction } from "@/app/[locale]/poll/competition-actions";
import { isKnockoutReentryOpen } from "@/lib/action-utils";

export const metadata: Metadata = {
  robots: {
    index: false,
    follow: false,
    googleBot: {
      index: false,
      follow: false,
    },
  },
};

export default async function PollLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();

  if (!session?.user?.id) {
    const locale = await getLocale();
    redirect({ href: "/login", locale });
  }

  const { isAdmin } = await getUserRoleAction();

  const competition = await getCompetitionAction();
  const showReentryBanner = isKnockoutReentryOpen(competition);
  const t = await getTranslations("predictions");

  return (
    <div className="min-h-screen">
      <PollNav isAdmin={isAdmin} />
      <div className="md:pl-56">
        <PollHeader />
        {showReentryBanner && (
          <div className="border-b border-amber-200 bg-amber-50 px-4 py-1.5 text-center text-xs text-amber-700 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-400">
            {t.rich("reentryBanner", {
              link: (chunks) => (
                <Link
                  href="/poll/leagues"
                  className="font-medium underline underline-offset-2"
                >
                  {chunks}
                </Link>
              ),
            })}
          </div>
        )}
        <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
          {children}
        </main>
      </div>
    </div>
  );
}
