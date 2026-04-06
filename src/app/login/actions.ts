"use server";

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
    return { error: "Invalid credentials." };
  }
  await signIn("credentials", {
    email: parsed.data.email,
    password: parsed.data.password,
    redirectTo: "/poll",
  });
  return { error: null };
}
