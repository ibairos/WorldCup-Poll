import type { MetadataRoute } from "next";
import { getSiteUrl, SITE_DEFAULT_LOCALE, SITE_LOCALES } from "@/lib/site-config";

export default function sitemap(): MetadataRoute.Sitemap {
  const siteUrl = getSiteUrl();
  const lastModified = new Date();

  const languages: Record<string, string> = Object.fromEntries(
    SITE_LOCALES.map((locale) => [locale, `${siteUrl}/${locale}`])
  );

  return [
    {
      url: `${siteUrl}/${SITE_DEFAULT_LOCALE}`,
      lastModified,
      changeFrequency: "weekly",
      priority: 1.0,
      alternates: {
        languages: {
          ...languages,
          "x-default": siteUrl,
        },
      },
    },
    ...SITE_LOCALES.filter((locale) => locale !== SITE_DEFAULT_LOCALE).map((locale) => ({
      url: `${siteUrl}/${locale}`,
      lastModified,
      changeFrequency: "weekly" as const,
      priority: 0.9,
      alternates: {
        languages: {
          ...languages,
          "x-default": siteUrl,
        },
      },
    })),
  ];
}
