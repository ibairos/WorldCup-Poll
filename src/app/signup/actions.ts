"use server";

import bcrypt from "bcryptjs";
import { AuthError } from "next-auth";
import { prisma } from "@/lib/prisma";
import { signupSchema } from "@/lib/validation/auth";
import { signIn } from "@/auth";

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
    return { error: parsed.error.issues[0]?.message ?? "Invalid sign up details." };
  }
  const { name, email, password } = parsed.data;
  const existingUser = await prisma.user.findUnique({
    where: { email },
  });
  if (existingUser?.password) {
    return { error: "An account with this email already exists." };
  }
  if (existingUser && !existingUser.password) {
    return { error: "This email is linked to Google. Use Google sign in." };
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
    await signIn("credentials", {
      email,
      password,
      redirectTo: "/poll",
    });
    return { error: null };
  } catch (e) {
    if (e instanceof AuthError) {
      return { error: "Account created but sign-in failed. Please try logging in." };
    }
    if (e && typeof e === "object" && "digest" in e) {
      throw e;
    }
    return { error: "Account created but sign-in failed. Please try logging in." };
  }
}
