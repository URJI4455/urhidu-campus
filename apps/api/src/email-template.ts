const BRAND = {
  navy: "#071B55",
  blue: "#0878F9",
  background: "#F7FAFE",
  text: "#172033",
  muted: "#64748B",
};

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) =>
    ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    })[character] ?? character,
  );
}

/**
 * Wraps existing transactional email content in the shared Campus design.
 * Callers continue to provide the message body; delivery and business logic
 * remain in the existing email/outbox pipeline.
 */
export function renderTransactionalEmail(subject: string, contentHtml: string) {
  const preheader = escapeHtml(subject);
  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="light">
  <meta name="supported-color-schemes" content="light">
  <title>${preheader}</title>
  <style>
    body { margin: 0; padding: 0; background: ${BRAND.background}; color: ${BRAND.text}; font-family: Arial, Helvetica, sans-serif; -webkit-text-size-adjust: 100%; }
    table { border-collapse: collapse; }
    a { color: ${BRAND.blue}; }
    .email-shell { width: 100%; background: ${BRAND.background}; padding: 32px 12px; }
    .email-card { width: 100%; max-width: 600px; background: #ffffff; border: 1px solid #e7edf5; border-radius: 14px; }
    .email-content { padding: 36px 40px; font-size: 16px; line-height: 1.65; color: ${BRAND.text}; overflow-wrap: anywhere; }
    .email-content h1, .email-content h2, .email-content h3 { color: ${BRAND.navy}; line-height: 1.3; }
    .email-content h2 { margin: 0 0 18px; font-size: 24px; }
    .email-content p { margin: 0 0 18px; }
    .email-content a { display: inline-block; padding: 12px 22px; border-radius: 8px; background: ${BRAND.blue}; color: #ffffff !important; font-weight: 700; text-decoration: none; }
    .email-footer { padding: 0 32px 28px; color: ${BRAND.muted}; font-size: 12px; line-height: 1.6; text-align: center; }
    @media only screen and (max-width: 480px) {
      .email-shell { padding: 16px 8px !important; }
      .email-content { padding: 28px 22px !important; font-size: 15px !important; }
      .email-content h2 { font-size: 21px !important; }
    }
  </style>
</head>
<body>
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;mso-hide:all;">${preheader}</div>
  <table role="presentation" width="100%" class="email-shell">
    <tr>
      <td align="center">
        <table role="presentation" width="600" class="email-card" style="max-width:600px;width:100%;background:#ffffff;border:1px solid #e7edf5;border-radius:14px;">
          <tr>
            <td align="center" style="padding:28px 24px 20px;border-bottom:1px solid #eef2f7;">
              <span style="font-family:Arial,Helvetica,sans-serif;font-size:27px;line-height:1;font-weight:700;letter-spacing:-0.8px;color:${BRAND.navy};">Campus</span>
            </td>
          </tr>
          <tr>
            <td class="email-content">${contentHtml}</td>
          </tr>
          <tr>
            <td class="email-footer">
              <strong style="color:${BRAND.navy};font-size:13px;">Campus</strong><br>
              This is an automated message from Campus. Please do not reply directly to this email.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  return { html, text: htmlToText(contentHtml) };
}

function htmlToText(html: string) {
  return html
    .replace(/<\s*br\s*\/?\s*>/gi, "\n")
    .replace(/<\/(p|div|h[1-6])\s*>/gi, "\n\n")
    .replace(/<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi, "$2 ($1)")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/[ \t]+/g, " ")
    .replace(/\n[ \t]+/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
