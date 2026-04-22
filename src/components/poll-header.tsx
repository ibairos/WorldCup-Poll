import { getTranslations } from "next-intl/server";
import { auth } from "@/auth";
import { signOutAction } from "@/app/[locale]/poll/auth-actions";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { LogOut } from "lucide-react";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { ThemeToggle } from "@/components/theme-toggle";

export async function PollHeader() {
  const session = await auth();
  const user = session?.user;
  const t = await getTranslations("common");

  if (!user) {
    return null;
  }

  const displayName = user.name ?? user.email ?? "User";
  const initials = displayName
    .split(" ")
    .filter(Boolean)
    .map((part: string) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <header className="sticky top-0 z-20 border-b border-border bg-card/80 backdrop-blur-md">
      <div className="h-0.5 bg-gold" />
      <div className="flex h-14 items-center justify-between px-6">
        <div className="md:hidden" />
        <div className="ml-auto flex items-center gap-3">
          <ThemeToggle />
          <LocaleSwitcher />
          <div className="text-right">
            <p className="text-sm font-medium leading-none">{displayName}</p>
            {user.email && (
              <p className="text-xs text-muted-foreground">{user.email}</p>
            )}
          </div>
          <Avatar className="size-8 ring-2 ring-primary/20">
            <AvatarImage src={user.image ?? undefined} alt={displayName} />
            <AvatarFallback className="bg-primary/10 text-xs font-semibold text-primary">{initials}</AvatarFallback>
          </Avatar>
          <form action={signOutAction}>
            <Button type="submit" variant="ghost" size="icon-sm" aria-label={t("signOut")}>
              <LogOut className="size-4" />
            </Button>
          </form>
        </div>
      </div>
    </header>
  );
}
