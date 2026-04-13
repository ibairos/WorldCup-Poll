"use server";

import { AuthError } from "next-auth";
import { signIn } from "@/auth";
import { loginSchema } from "@/lib/validation/auth";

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
    await signIn("credentials", {
      email: parsed.data.email,
      password: parsed.data.password,
      redirectTo: "/poll",
    });
    return { error: null };
  } catch (e) {
    if (e instanceof AuthError) {
      return { error: "INVALID_EMAIL_OR_PASSWORD" };
    }
    throw e;
  }
}
