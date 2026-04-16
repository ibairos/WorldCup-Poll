"use server";

import bcrypt from "bcryptjs";
import { AuthError } from "next-auth";
import { prisma } from "@/lib/prisma";
import { signupSchema } from "@/lib/validation/auth";
import { signIn } from "@/auth";
import { getLocale } from "next-intl/server";
import { routing } from "@/i18n/routing";

export async function signupAction(
  _prevState: { error?: string | null },
  formData: FormData
) {
  const data = {
    name: formData.get("name"),
    email: formData.get("email"),
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
  };
  const parsed = signupSchema.safeParse(data);
  if (!parsed.success) {
    return { error: "INVALID_INPUT" };
  }
  const { name, email, password } = parsed.data;
  const existingUser = await prisma.user.findUnique({
    where: { email },
  });
  if (existingUser?.password) {
    return { error: "EMAIL_ALREADY_EXISTS" };
  }
  if (existingUser && !existingUser.password) {
    return { error: "EMAIL_LINKED_TO_GOOGLE" };
  }
  const hashedPassword = await bcrypt.hash(password, 12);
  await prisma.user.create({
    data: {
      name,
      email,
      password: hashedPassword,
    },
  });
  try {
    const locale = await getLocale();
    const prefix = locale === routing.defaultLocale ? "" : `/${locale}`;
    const callbackUrl = formData.get("callbackUrl") as string | null;
    const redirectTo = callbackUrl && callbackUrl.startsWith("/")
      ? `${prefix}${callbackUrl}`
      : `${prefix}/poll`;
    await signIn("credentials", {
      email,
      password,
      redirectTo,
    });
    return { error: null };
  } catch (e) {
    if (e instanceof AuthError) {
      return { error: "SIGNUP_OK_SIGNIN_FAILED" };
    }
    if (e && typeof e === "object" && "digest" in e) {
      throw e;
    }
    return { error: "SIGNUP_OK_SIGNIN_FAILED" };
  }
}
