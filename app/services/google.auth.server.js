import { google } from "googleapis";

/**
 * Central Google auth.
 *
 * We use ONE service account for everything (Drive + Sheets + Gmail). Because the
 * backend runs unattended on Cloud Run, we cannot do an interactive OAuth consent
 * screen. Two supported credential modes:
 *
 *  A) Domain-wide delegation (recommended for littlequrankids.sg Workspace):
 *     The service account impersonates a real Workspace user (GOOGLE_IMPERSONATE_USER,
 *     e.g. teachers@littlequrankids.sg). Files land in that user's Drive, emails are
 *     sent as that user. Requires a Workspace admin to authorize the service account's
 *     client ID for the scopes below (see SETUP.md step 4).
 *
 *  B) Plain service account (no Workspace / personal Gmail):
 *     Leave GOOGLE_IMPERSONATE_USER empty. Drive uploads then require a Shared Drive
 *     (GOOGLE_DRIVE_FOLDER_ID must point to a folder inside a Shared Drive), and Gmail
 *     send is NOT available — set MAIL_TRANSPORT=smtp in that case (see mail.server.js).
 *
 * The service account key JSON is provided base64-encoded in GOOGLE_SERVICE_ACCOUNT_KEY
 * (so it survives Cloud Run / Secret Manager env vars without newline mangling).
 */

const SCOPES = [
  "https://www.googleapis.com/auth/drive.file",
  "https://www.googleapis.com/auth/spreadsheets",
  "https://www.googleapis.com/auth/gmail.send",
];

let cachedAuth = null;

function loadServiceAccountKey() {
  const raw = process.env.GOOGLE_SERVICE_ACCOUNT_KEY;
  if (!raw) {
    throw new Error(
      "GOOGLE_SERVICE_ACCOUNT_KEY is not set. Provide the service account JSON, base64-encoded.",
    );
  }
  // Accept either raw JSON or base64-encoded JSON.
  const text = raw.trim().startsWith("{")
    ? raw
    : Buffer.from(raw, "base64").toString("utf8");
  return JSON.parse(text);
}

/**
 * Returns a cached GoogleAuth client scoped for Drive/Sheets/Gmail.
 */
export function getGoogleAuth() {
  if (cachedAuth) return cachedAuth;

  const key = loadServiceAccountKey();
  const impersonate = process.env.GOOGLE_IMPERSONATE_USER || undefined;

  cachedAuth = new google.auth.JWT({
    email: key.client_email,
    key: key.private_key,
    scopes: SCOPES,
    subject: impersonate, // undefined => plain service account (mode B)
  });

  return cachedAuth;
}

export function driveClient() {
  return google.drive({ version: "v3", auth: getGoogleAuth() });
}

export function sheetsClient() {
  return google.sheets({ version: "v4", auth: getGoogleAuth() });
}

export function gmailClient() {
  return google.gmail({ version: "v1", auth: getGoogleAuth() });
}
