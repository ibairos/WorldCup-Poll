import { Users, ChevronRight } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-utils";
import { Link } from "@/i18n/navigation";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface LeagueLayoutProps {
  children: React.ReactNode;
  params: Promise<{ leagueId: string }>;
}

export default async function LeagueLayout({ children, params }: LeagueLayoutProps) {
  const { leagueId } = await params;
  const t = await getTranslations("leagues");

  let leagueName: string | null = null;
  let otherLeagues: { id: string; name: string }[] = [];

  try {
    const user = await requireAuth();

    const [currentLeague, memberships] = await Promise.all([
      prisma.league.findUnique({
        where: { id: leagueId },
        select: { name: true },
      }),
      prisma.leagueMembership.findMany({
        where: { userId: user.id },
        select: { league: { select: { id: true, name: true } } },
        orderBy: { joinedAt: "asc" },
      }),
    ]);

    leagueName = currentLeague?.name ?? null;
    otherLeagues = memberships
      .map((m) => m.league)
      .filter((l) => l.id !== leagueId);
  } catch {
    // If auth fails, just render children without breadcrumb
  }

  if (!leagueName) {
    return <>{children}</>;
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
        <Link
          href="/poll/leagues"
          className="flex items-center gap-1 transition-colors hover:text-foreground"
        >
          <Users className="size-3.5" />
          {t("currentLeague")}
        </Link>
        <ChevronRight className="size-3" />
        <Badge variant="secondary" className="font-medium">
          {leagueName}
        </Badge>
        {otherLeagues.length > 0 && (
          <>
            <span className="text-muted-foreground/50">·</span>
            <span className="text-xs text-muted-foreground/70">{t("switchLeague")}:</span>
            {otherLeagues.map((league) => (
              <Link
                key={league.id}
                href={`/poll/leagues/${league.id}`}
                className={cn(
                  "rounded-md px-2 py-0.5 text-xs transition-colors",
                  "bg-muted/50 hover:bg-muted hover:text-foreground"
                )}
              >
                {league.name}
              </Link>
            ))}
          </>
        )}
      </div>
      {children}
    </div>
  );
}
