import nodemailer from "nodemailer";

type SendMailOptions = {
  to: string;
  subject: string;
  text: string;
  html?: string;
};

function getTransport() {
  const host = process.env.SMTP_HOST;
  const port = process.env.SMTP_PORT;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (!host || !port || !user || !pass) {
    return null;
  }

  const portNumber = Number(port);
  return nodemailer.createTransport({
    host,
    port: portNumber,
    secure: portNumber === 465,
    auth: { user, pass },
  });
}

export function isEmailConfigured(): boolean {
  return Boolean(
    process.env.SMTP_HOST &&
      process.env.SMTP_PORT &&
      process.env.SMTP_USER &&
      process.env.SMTP_PASS
  );
}

export async function sendMail({ to, subject, text, html }: SendMailOptions): Promise<void> {
  const transport = getTransport();
  const from = process.env.EMAIL_FROM ?? process.env.SMTP_USER;

  if (!transport || !from) {
    console.warn(
      "[email] SMTP is not configured. Email not sent. Contents below:\n" +
        `To: ${to}\nSubject: ${subject}\n${text}`
    );
    return;
  }

  await transport.sendMail({
    from,
    to,
    subject,
    text,
    html: html ?? text,
  });
}
