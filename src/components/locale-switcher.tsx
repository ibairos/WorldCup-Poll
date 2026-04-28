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
      <path d="M0 0L20 14M20 0L0 14" stroke="#009B48" strokeWidth="1.8" />
      <path d="M0 6.5h20v1H0z" fill="#fff" />
      <path d="M9.5 0v14h1V0z" fill="#fff" />
    </svg>
  );
}

function Senyera({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 14" className={className} aria-hidden="true">
      <rect width="20" height="14" fill="#FCDD09" />
      <path d="M0 1.556h20v1.556H0zM0 4.667h20v1.556H0zM0 7.778h20v1.556H0zM0 10.889h20V12.444H0z" fill="#DA121A" />
    </svg>
  );
}

const localeConfig = [
  { code: "es", label: "Español", flag: "🇪🇸", custom: null },
  { code: "en", label: "English", flag: "🇬🇧", custom: null },
  { code: "eu", label: "Euskara", flag: null, custom: "ikurrina" },
  { code: "ca", label: "Català", flag: null, custom: "senyera" },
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
            ) : loc.custom === "senyera" ? (
              <Senyera className="mr-2 inline-block size-4 rounded-sm" />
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
