import type { Metadata } from "next";
import { auth } from "@/auth";
import { redirect } from "@/i18n/navigation";
import { getLocale } from "next-intl/server";
import { getUserRoleAction } from "@/lib/auth-utils";
import { PollNav } from "@/components/poll-nav";
import { PollHeader } from "@/components/poll-header";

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

  return (
    <div className="min-h-screen">
      <PollNav isAdmin={isAdmin} />
      <div className="md:pl-56">
        <PollHeader />
        <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
          {children}
        </main>
      </div>
    </div>
  );
}
