export function getSiteUrl(): string {
  const url = process.env.NEXT_PUBLIC_SITE_URL;
  if (!url) {
    throw new Error(
      "NEXT_PUBLIC_SITE_URL is not set. Please define it in your environment (e.g. https://porramundial.duckdns.org)."
    );
  }
  return url.replace(/\/$/, "");
}

export const SITE_LOCALES = ["es", "en", "eu", "ca"] as const;
export const SITE_DEFAULT_LOCALE = "es" as const;

export type SiteLocale = (typeof SITE_LOCALES)[number];

export const OG_LOCALE_MAP: Record<SiteLocale, string> = {
  es: "es_ES",
  en: "en_US",
  eu: "eu_ES",
  ca: "ca_ES",
};
