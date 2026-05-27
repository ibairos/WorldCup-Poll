import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Trophy, Users, AlertTriangle } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Link, redirect } from "@/i18n/navigation";
import { auth } from "@/auth";
import { getInviteInfoAction } from "@/app/[locale]/poll/leagues/invite-actions";
import { prisma } from "@/lib/prisma";
import { JoinViaInviteForm } from "@/components/join-via-invite-form";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

type JoinPageProps = {
  params: Promise<{ locale: string; token: string }>;
};

export default async function JoinPage(props: JoinPageProps) {
  const { locale, token } = await props.params;
  setRequestLocale(locale);

  const session = await auth();
  const t = await getTranslations("invite");
  const te = await getTranslations("errors");

  if (!session?.user?.id) {
    redirect({ href: `/login?callbackUrl=/join/${token}`, locale });
  }

  const { error, invite } = await getInviteInfoAction(token);

  if (error || !invite) {
    const errorKey = error ?? "INVITE_NOT_FOUND";
    return (
      <div className="gradient-hero field-pattern flex min-h-screen items-center justify-center px-6 py-16">
        <Card className="w-full max-w-md border-0 shadow-2xl">
          <CardHeader className="text-center">
            <div className="mx-auto mb-2 flex size-12 items-center justify-center rounded-full bg-destructive/10">
              <AlertTriangle className="size-6 text-destructive" />
            </div>
            <CardTitle className="text-2xl">{t("invalidInvite")}</CardTitle>
            <CardDescription>{te(errorKey)}</CardDescription>
          </CardHeader>
          <CardContent className="flex justify-center">
            <Link
              href="/poll"
              className={cn(buttonVariants({ variant: "default" }))}
            >
              {t("goToPoll")}
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  const userId = session!.user!.id!;

  const existingMembership = await prisma.leagueMembership.findUnique({
    where: { userId_leagueId: { userId, leagueId: invite.leagueId } },
  });

  if (existingMembership) {
    return (
      <div className="gradient-hero field-pattern flex min-h-screen items-center justify-center px-6 py-16">
        <Card className="w-full max-w-md border-0 shadow-2xl">
          <CardHeader className="text-center">
            <div className="mx-auto mb-2 flex size-12 items-center justify-center rounded-full bg-primary/10">
              <Users className="size-6 text-primary" />
            </div>
            <CardTitle className="text-2xl">{invite.leagueName}</CardTitle>
            <CardDescription>{t("alreadyMember")}</CardDescription>
          </CardHeader>
          <CardContent className="flex justify-center">
            <Link
              href={`/poll/leagues/${invite.leagueId}`}
              className={cn(buttonVariants({ variant: "default" }))}
            >
              {t("viewLeague")}
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="gradient-hero field-pattern flex min-h-screen items-center justify-center px-6 py-16">
      <Card className="w-full max-w-md border-0 shadow-2xl">
        <CardHeader className="text-center">
          <div className="mx-auto mb-2 flex size-12 items-center justify-center rounded-full bg-primary/10">
            <Trophy className="size-6 text-primary" />
          </div>
          <CardTitle className="text-2xl">{t("joinTitle")}</CardTitle>
          <CardDescription>
            {t("joinDescription", { league: invite.leagueName, count: invite.memberCount })}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <JoinViaInviteForm token={token} leagueName={invite.leagueName} />
        </CardContent>
      </Card>
    </div>
  );
}
