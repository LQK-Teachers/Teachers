import { gmailClient } from "./google.auth.server";

/**
 * Send the "your workbook is ready" email with a Google Drive download LINK
 * (not an attachment, per requirements).
 *
 * Default transport is the Gmail API via the same service account (requires
 * domain-wide delegation + GOOGLE_IMPERSONATE_USER so we send as a real
 * littlequrankids.sg address). Set MAIL_TRANSPORT=smtp to fall back to SMTP
 * (e.g. a Gmail App Password) — see the smtp branch below.
 */

const FROM = process.env.MAIL_FROM || process.env.GOOGLE_IMPERSONATE_USER || "teachers@littlequrankids.sg";
const FROM_NAME = process.env.MAIL_FROM_NAME || "Little Quran Kids";

function buildHtml({ childName, driveLink }) {
  return `<!doctype html><html><body style="font-family:Arial,Helvetica,sans-serif;color:#2b2b40;line-height:1.6;">
    <div style="max-width:560px;margin:0 auto;padding:24px;">
      <h2 style="color:#4a6cf7;">JazakAllah Khair for your order! 🌙</h2>
      <p>Assalamu Alaikum,</p>
      <p><b>${escapeHtml(childName)}</b>'s personalized Little Quran Kids workbook is ready.
         You can view and download the PDF here:</p>
      <p style="text-align:center;margin:28px 0;">
        <a href="${driveLink}" style="background:#4a6cf7;color:#fff;text-decoration:none;
           padding:14px 28px;border-radius:10px;font-weight:bold;display:inline-block;">
          📘 Download ${escapeHtml(childName)}'s Workbook
        </a>
      </p>
      <p style="font-size:13px;color:#888;">If the button doesn't work, copy this link into your browser:<br/>
         <a href="${driveLink}">${escapeHtml(driveLink)}</a></p>
      <hr style="border:none;border-top:1px solid #eee;margin:24px 0;"/>
      <p style="font-size:13px;color:#999;">With love,<br/>The Little Quran Kids Team · littlequrankids.sg</p>
    </div></body></html>`;
}

function escapeHtml(s = "") {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/**
 * Build a raw RFC 2822 message and base64url-encode it for the Gmail API.
 */
function buildRawMessage({ to, subject, html }) {
  const message = [
    `From: ${FROM_NAME} <${FROM}>`,
    `To: ${to}`,
    `Subject: ${subject}`,
    "MIME-Version: 1.0",
    'Content-Type: text/html; charset="UTF-8"',
    "Content-Transfer-Encoding: 7bit",
    "",
    html,
  ].join("\r\n");

  return Buffer.from(message)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

export async function sendWorkbookEmail({ to, childName, driveLink }) {
  const subject = `📘 ${childName}'s Little Quran Kids Workbook is ready!`;
  const html = buildHtml({ childName, driveLink });

  if ((process.env.MAIL_TRANSPORT || "gmail") === "smtp") {
    return sendViaSmtp({ to, subject, html });
  }

  const gmail = gmailClient();
  await gmail.users.messages.send({
    userId: "me",
    requestBody: { raw: buildRawMessage({ to, subject, html }) },
  });
}

/**
 * Optional SMTP fallback (Gmail App Password or any SMTP provider).
 * Requires `nodemailer` — install it and set SMTP_* env vars to use this path.
 */
async function sendViaSmtp({ to, subject, html }) {
  const { default: nodemailer } = await import("nodemailer");
  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST || "smtp.gmail.com",
    port: Number(process.env.SMTP_PORT || 465),
    secure: String(process.env.SMTP_SECURE || "true") === "true",
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
  await transporter.sendMail({
    from: `${FROM_NAME} <${FROM}>`,
    to,
    subject,
    html,
  });
}
