"use server";

import { AuthError } from "next-auth";
import { signIn } from "@/auth";
import { loginSchema } from "@/lib/validation/auth";
import { getLocale } from "next-intl/server";
import { routing } from "@/i18n/routing";

export async function loginAction(
  _prevState: { error?: string | null },
  formData: FormData
) {
  const data = {
    email: formData.get("email"),
    password: formData.get("password"),
  };
  const parsed = loginSchema.safeParse(data);
  if (!parsed.success) {
    return { error: "INVALID_CREDENTIALS" };
  }
  try {
    const locale = await getLocale();
    const prefix = locale === routing.defaultLocale ? "" : `/${locale}`;
    const callbackUrl = formData.get("callbackUrl") as string | null;
    const redirectTo = callbackUrl && callbackUrl.startsWith("/")
      ? `${prefix}${callbackUrl}`
      : `${prefix}/poll`;
    await signIn("credentials", {
      email: parsed.data.email,
      password: parsed.data.password,
      redirectTo,
    });
    return { error: null };
  } catch (e) {
    if (e instanceof AuthError) {
      return { error: "INVALID_EMAIL_OR_PASSWORD" };
    }
    throw e;
  }
}
