"use server";

import { signOut } from "@/auth";
import { getLocale } from "next-intl/server";
import { routing } from "@/i18n/routing";

export async function signOutAction() {
  const locale = await getLocale();
  const prefix = locale === routing.defaultLocale ? "" : `/${locale}`;
  await signOut({ redirectTo: `${prefix}/login` });
}
