import "server-only";
import { Resend } from "resend";
import { env } from "@/lib/config";

export type Mail = {
  to: string;
  subject: string;
  text: string;
  html?: string;
};

/**
 * Sends transactional email.
 * Without RESEND_API_KEY (local development) the message is logged and appended
 * to .dev-mail.log so links are clickable — never silently dropped.
 */
export async function sendMail(mail: Mail) {
  if (!env.RESEND_API_KEY) {
    if (env.isProd) {
      throw new Error("RESEND_API_KEY is not configured — cannot deliver transactional email");
    }
    const entry = [
      "─".repeat(72),
      `to: ${mail.to}`,
      `subject: ${mail.subject}`,
      "",
      mail.text,
      "",
    ].join("\n");
    console.log(entry);
    const { appendFile } = await import("node:fs/promises");
    await appendFile(".dev-mail.log", `${entry}\n`).catch(() => {});
    return { delivered: false as const };
  }

  const resend = new Resend(env.RESEND_API_KEY);
  const { error } = await resend.emails.send({
    from: env.EMAIL_FROM,
    to: mail.to,
    subject: mail.subject,
    text: mail.text,
    html: mail.html ?? `<pre style="font-family:ui-monospace,monospace;white-space:pre-wrap">${escapeHtml(mail.text)}</pre>`,
  });

  if (error) throw new Error(`Email delivery failed: ${error.message}`);
  return { delivered: true as const };
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

export function buttonHtml(label: string, href: string) {
  return `<a href="${href}" style="display:inline-block;background:#d6fb4f;color:#08090a;padding:10px 16px;border-radius:2px;font-weight:600;text-decoration:none">${label}</a>`;
}
