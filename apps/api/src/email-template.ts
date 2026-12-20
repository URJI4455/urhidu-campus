const BRAND = {
  navy: "#071B55",
  blue: "#0878F9",
  darkerBlue: "#0758D8",
  sky: "#16A8F0",
  background: "#F7FAFE",
  text: "#172033",
  muted: "#64748B",
  line: "#E7EDF5",
} as const;

const EMBLEM_URL = "https://campus.urhidu.com/campus-mark.png";

function escapeHtml(value: string) {
  return value.replace(
    /[&<>"']/g,
    (character) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        character
      ] ?? character,
  );
}

function safeEmailBody(contentHtml: string) {
  return contentHtml
    .replace(/<!--[^]*?-->/g, "")
    .replace(
      /<(script|style|iframe|object|embed|svg|math)\b[^>]*>[^]*?<\/\1\s*>/gi,
      "",
    )
    .replace(/<(script|style|iframe|object|embed|svg|math)\b[^>]*\/?\s*>/gi, "")
    .replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/\s+(href|src)\s*=\s*(["'])\s*(?:javascript|data):[^]*?\2/gi, "")
    .replace(
      /<a\b([^>]*)>([^]*?)<\/a\s*>/gi,
      (_tag, attributes: string, label: string) => {
        const href = attributes.match(/\bhref\s*=\s*(["'])(.*?)\1/i)?.[2] ?? "";
        if (!href || !/^(https?:|mailto:|\/)/i.test(href))
          return label.replace(/<[^>]+>/g, "");
        return `<a href="${escapeHtml(href)}" style="display:inline-block;padding:12px 22px;border-radius:8px;background:${BRAND.blue};color:#ffffff;text-decoration:none;font-family:Arial,Helvetica,sans-serif;font-size:15px;font-weight:700;line-height:1.4;">${label}</a>`;
      },
    );
}

function decodeEntities(value: string) {
  return value
    .replace(/&#x([0-9a-f]+);?/gi, (_match, code: string) =>
      String.fromCodePoint(Number.parseInt(code, 16)),
    )
    .replace(/&#([0-9]+);?/g, (_match, code: string) =>
      String.fromCodePoint(Number.parseInt(code, 10)),
    )
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'");
}

function htmlToText(html: string) {
  return decodeEntities(
    safeEmailBody(html)
      .replace(/<a\b[^>]*href="([^"]*)"[^>]*>([^]*?)<\/a>/gi, "$2 ($1)")
      .replace(/<\s*br\s*\/?\s*>/gi, "\n")
      .replace(/<\s*li\b[^>]*>/gi, "• ")
      .replace(/<\/li\s*>/gi, "\n")
      .replace(/<\/(p|div|h[1-6]|tr)\s*>/gi, "\n\n")
      .replace(/<[^>]+>/g, "")
      .replace(/[ \t]+/g, " ")
      .replace(/\n[ \t]+/g, "\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim(),
  );
}

/** Wrap existing worker content with the shared Campus transactional layout. */
export function renderTransactionalEmail(
  subject: string,
  contentHtml: string,
  preheader = subject,
) {
  const safeSubject = escapeHtml(subject);
  const safePreheader = escapeHtml(preheader);
  const body = safeEmailBody(contentHtml);
  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="light">
  <meta name="supported-color-schemes" content="light">
  <title>${safeSubject}</title>
  <style>
    body { margin: 0 !important; padding: 0 !important; background: ${BRAND.background}; color: ${BRAND.text}; font-family: Arial, Helvetica, sans-serif; -webkit-text-size-adjust: 100%; }
    table { border-collapse: collapse; }
    a { color: ${BRAND.blue}; }
    @media only screen and (max-width: 480px) {
      .email-shell { padding: 16px 8px !important; }
      .email-content { padding: 28px 22px !important; font-size: 15px !important; }
      .email-content h2 { font-size: 21px !important; }
    }
  </style>
</head>
<body style="margin:0;padding:0;background:${BRAND.background};color:${BRAND.text};font-family:Arial,Helvetica,sans-serif;-webkit-text-size-adjust:100%;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;mso-hide:all;">${safePreheader}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="email-shell" style="width:100%;background:${BRAND.background};">
    <tr><td align="center" style="padding:32px 12px;">
      <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" class="email-card" style="width:100%;max-width:600px;background:#ffffff;border:1px solid ${BRAND.line};">
        <tr><td align="center" style="padding:24px 20px;border-bottom:1px solid ${BRAND.line};">
          <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
            <td valign="middle" style="padding-right:12px;"><img src="${EMBLEM_URL}" width="48" height="43" alt="Campus emblem" style="display:block;width:48px;height:43px;border:0;outline:none;text-decoration:none;"></td>
            <td valign="middle" style="font-family:Arial,Helvetica,sans-serif;color:${BRAND.navy};line-height:1.05;text-align:left;"><span style="display:block;font-size:10px;font-weight:700;letter-spacing:2px;">URHIDU</span><span style="display:block;font-size:27px;font-weight:700;letter-spacing:-0.5px;">Campus</span></td>
          </tr></table>
        </td></tr>
        <tr><td class="email-content" style="padding:36px 40px;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.65;color:${BRAND.text};overflow-wrap:anywhere;">${body}</td></tr>
        <tr><td align="center" style="padding:20px 28px 24px;border-top:1px solid ${BRAND.line};font-family:Arial,Helvetica,sans-serif;color:${BRAND.muted};font-size:12px;line-height:1.6;text-align:center;"><strong style="color:${BRAND.navy};font-size:13px;">URHIDU Technologies</strong><br>This is an automated message from Campus. Please do not reply directly to this email.</td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
  return { html, text: htmlToText(contentHtml) };
}
