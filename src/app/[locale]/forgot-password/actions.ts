"use server";

import crypto from "crypto";
import { getLocale, getTranslations } from "next-intl/server";
import { prisma } from "@/lib/prisma";
import { forgotPasswordSchema } from "@/lib/validation/auth";
import { sendMail } from "@/lib/email";
import { getSiteUrl } from "@/lib/site-config";
import { routing } from "@/i18n/routing";

const TOKEN_TTL_MS = 60 * 60 * 1000; // 1 hour

export async function forgotPasswordAction(
  _prevState: { error?: string | null; success?: boolean },
  formData: FormData
): Promise<{ error?: string | null; success?: boolean }> {
  const parsed = forgotPasswordSchema.safeParse({
    email: formData.get("email"),
  });
  if (!parsed.success) {
    return { error: "INVALID_INPUT" };
  }

  const { email } = parsed.data;
  const user = await prisma.user.findUnique({ where: { email } });

  // Only send a reset email to credentials-based accounts. We always return a
  // generic success response to avoid leaking which emails are registered.
  if (user?.password) {
    const rawToken = crypto.randomBytes(32).toString("hex");
    const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
    const expires = new Date(Date.now() + TOKEN_TTL_MS);

    await prisma.passwordResetToken.deleteMany({ where: { userId: user.id } });
    await prisma.passwordResetToken.create({
      data: { tokenHash, userId: user.id, expires },
    });

    const locale = await getLocale();
    const prefix = locale === routing.defaultLocale ? "" : `/${locale}`;
    const resetUrl = `${getSiteUrl()}${prefix}/reset-password/${rawToken}`;

    const t = await getTranslations("auth");
    const intro = t("resetEmailIntro");
    const linkText = t("resetEmailLinkText");
    const expiryNote = t("resetEmailExpiryNote");
    const text = `${intro}\n\n${resetUrl}\n\n${expiryNote}`;
    const html = `<p>${intro}</p><p><a href="${resetUrl}">${linkText}</a></p><p>${expiryNote}</p>`;
    try {
      await sendMail({
        to: email,
        subject: t("resetEmailSubject"),
        text,
        html,
      });
    } catch (e) {
      console.error("[forgotPasswordAction] Failed to send reset email:", e);
    }

  }

  return { success: true, error: null };
}
