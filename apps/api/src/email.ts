import { Resend } from "resend";
import { renderTransactionalEmail } from "./email-template.js";

let client: Resend | undefined;
function getClient() {
  const key = process.env.RESEND_API_KEY;
  if (!key) return undefined;
  client ??= new Resend(key);
  return client;
}

/**
 * Existing email delivery entry point.
 * The signature stays unchanged so existing worker/outbox callers continue
 * using the same Resend integration and delivery pipeline.
 */
export async function sendEmail(
  to: string,
  subject: string,
  contentHtml: string,
) {
  const resend = getClient();
  if (!resend) {
    if (process.env.NODE_ENV === "production")
      throw new Error("RESEND_API_KEY is required in production");
    console.info(`[dev email] to=${to} subject=${subject} (body redacted)`);
    return { id: `dev-${Date.now()}` };
  }

  const message = renderTransactionalEmail(subject, contentHtml);
  const { data, error } = await resend.emails.send({
    from: process.env.EMAIL_FROM || "Campus <no-reply@example.edu>",
    to,
    subject,
    html: message.html,
    text: message.text,
  });
  if (error) throw new Error(error.message);
  return data;
}
