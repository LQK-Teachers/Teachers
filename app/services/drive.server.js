import { Readable } from "stream";
import { driveClient } from "./google.auth.server";

/**
 * Upload a PDF buffer to Google Drive and return a shareable download link.
 *
 * GOOGLE_DRIVE_FOLDER_ID: the folder to drop workbooks into. With domain-wide
 * delegation this is a normal folder in the impersonated user's Drive; with a
 * plain service account it must live inside a Shared Drive.
 *
 * The file is shared as "anyone with the link can view" so the customer can open
 * it from the email without a Google account. If you prefer restricted access,
 * set DRIVE_PUBLIC=false and share explicitly instead.
 */
export async function uploadPdfToDrive({ buffer, fileName }) {
  const drive = driveClient();
  const folderId = process.env.GOOGLE_DRIVE_FOLDER_ID;

  const createRes = await drive.files.create({
    requestBody: {
      name: fileName,
      mimeType: "application/pdf",
      ...(folderId ? { parents: [folderId] } : {}),
    },
    media: {
      mimeType: "application/pdf",
      body: Readable.from(buffer),
    },
    fields: "id, name, webViewLink, webContentLink",
    supportsAllDrives: true,
  });

  const fileId = createRes.data.id;

  if (process.env.DRIVE_PUBLIC !== "false") {
    await drive.permissions.create({
      fileId,
      requestBody: { role: "reader", type: "anyone" },
      supportsAllDrives: true,
    });
  }

  // webContentLink forces download; webViewLink opens the in-browser Drive viewer.
  const link =
    createRes.data.webViewLink ||
    `https://drive.google.com/file/d/${fileId}/view`;

  return { fileId, link, downloadLink: createRes.data.webContentLink || link };
}
