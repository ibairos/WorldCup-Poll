"use client";

import { useLocale } from "next-intl";
import { usePathname, useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Globe } from "lucide-react";

function Ikurrina({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 14" className={className} aria-hidden="true">
      <rect width="20" height="14" fill="#D52B1E" />
      <path d="M0 0h20v1H0zM0 13h20v1H0zM0 6.5h20v1H0z" fill="#009B48" />
      <path d="M9.5 0v14h1V0z" fill="#009B48" />
      <path d="M0 0L20 14M20 0L0 14" stroke="#fff" strokeWidth="1.8" />
    </svg>
  );
}

const localeConfig = [
  { code: "es", label: "Español", flag: "🇪🇸" },
  { code: "en", label: "English", flag: "🇬🇧" },
  { code: "eu", label: "Euskara", flag: null },
] as const;

export function LocaleSwitcher() {
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();

  function handleChange(newLocale: string) {
    router.replace(pathname, { locale: newLocale });
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" aria-label="Change language" />}>
        <Globe className="size-4" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {localeConfig.map((loc) => (
          <DropdownMenuItem
            key={loc.code}
            onClick={() => handleChange(loc.code)}
            className={loc.code === locale ? "bg-muted" : undefined}
          >
            {loc.flag ? (
              <span className="mr-2">{loc.flag}</span>
            ) : (
              <Ikurrina className="mr-2 inline-block size-4 rounded-sm" />
            )}
            {loc.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
