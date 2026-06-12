"use server";

import crypto from "crypto";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { resetPasswordSchema } from "@/lib/validation/auth";

function hashToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

export async function isResetTokenValid(rawToken: string): Promise<boolean> {
  if (!rawToken) {
    return false;
  }
  const record = await prisma.passwordResetToken.findUnique({
    where: { tokenHash: hashToken(rawToken) },
  });
  return Boolean(record && record.expires > new Date());
}

export async function resetPasswordAction(
  _prevState: { error?: string | null; success?: boolean },
  formData: FormData
): Promise<{ error?: string | null; success?: boolean }> {
  const rawToken = formData.get("token");
  if (typeof rawToken !== "string" || !rawToken) {
    return { error: "INVALID_OR_EXPIRED_TOKEN" };
  }

  const parsed = resetPasswordSchema.safeParse({
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
  });
  if (!parsed.success) {
    return { error: "INVALID_INPUT" };
  }

  const record = await prisma.passwordResetToken.findUnique({
    where: { tokenHash: hashToken(rawToken) },
  });
  if (!record || record.expires <= new Date()) {
    return { error: "INVALID_OR_EXPIRED_TOKEN" };
  }

  const hashedPassword = await bcrypt.hash(parsed.data.password, 12);
  await prisma.$transaction([
    prisma.user.update({
      where: { id: record.userId },
      data: { password: hashedPassword },
    }),
    prisma.passwordResetToken.deleteMany({ where: { userId: record.userId } }),
  ]);

  return { success: true, error: null };
}
