"use client";

import Image from "next/image";
import { usePathname } from "@/i18n/navigation";
import { Link } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import {
  LayoutDashboard,
  Users,
  Calendar,
  Shield,
  Trophy,
  BookOpen,
  Menu,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { useState } from "react";

interface NavItem {
  labelKey: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  adminOnly?: boolean;
}

const navItems: NavItem[] = [
  { labelKey: "dashboard", href: "/poll", icon: LayoutDashboard },
  { labelKey: "leagues", href: "/poll/leagues", icon: Users },
  { labelKey: "matches", href: "/poll/matches", icon: Calendar },
  { labelKey: "leaderboard", href: "/poll/leaderboard", icon: Trophy },
  { labelKey: "rules", href: "/poll/rules", icon: BookOpen },
  { labelKey: "admin", href: "/poll/admin", icon: Shield, adminOnly: true },
];

interface PollNavProps {
  isAdmin: boolean;
}

export function PollNav({ isAdmin }: PollNavProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const t = useTranslations("nav");
  const tc = useTranslations("common");

  const filteredItems = navItems.filter(
    (item) => !item.adminOnly || isAdmin
  );

  function isActive(href: string) {
    if (href === "/poll") {
      return pathname === "/poll";
    }
    return pathname.startsWith(href);
  }

  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        className="fixed top-4 left-4 z-50 md:hidden"
        onClick={() => setMobileOpen(!mobileOpen)}
        aria-label={mobileOpen ? t("closeNavigation") : t("openNavigation")}
      >
        {mobileOpen ? <X className="size-5" /> : <Menu className="size-5" />}
      </Button>

      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/50 md:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex w-56 flex-col bg-sidebar transition-transform duration-200 md:translate-x-0",
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <div className="flex h-14 items-center gap-2.5 border-b border-sidebar-border px-4">
          <Image
            src="/logo-48.png"
            alt=""
            width={28}
            height={28}
            className="rounded-md"
          />
          <span className="text-sm font-bold tracking-tight text-sidebar-foreground">{tc("appName")}</span>
        </div>

        <nav className="flex flex-1 flex-col gap-1 p-3">
          {filteredItems.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                  active
                    ? "bg-sidebar-primary text-sidebar-primary-foreground shadow-sm"
                    : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground"
                )}
              >
                <Icon className="size-4" />
                {t(item.labelKey)}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-sidebar-border p-4">
          <p className="text-[10px] uppercase tracking-widest text-sidebar-foreground/30">
            FIFA World Cup 2026™
          </p>
        </div>
      </aside>
    </>
  );
}
