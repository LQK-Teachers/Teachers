import { sheetsClient } from "./google.auth.server";

/**
 * Append one row per workbook order to a Google Sheet so the shop owner has an
 * at-a-glance log without opening a database tool.
 *
 * GOOGLE_SHEET_ID: the spreadsheet id (from its URL). The tab is "Orders" by
 * default; create it with the header row once (see SETUP.md) or let the first
 * append define column order. Columns (A..K):
 *   Timestamp | Order | Email | Child | Age | Color | Theme | Tier | Status | DriveLink | Error
 */
const SHEET_TAB = process.env.GOOGLE_SHEET_TAB || "Orders";

export async function logOrderToSheet(row) {
  const spreadsheetId = process.env.GOOGLE_SHEET_ID;
  if (!spreadsheetId) {
    console.warn("[sheets] GOOGLE_SHEET_ID not set — skipping sheet log.");
    return;
  }

  const sheets = sheetsClient();
  const values = [
    [
      row.timestamp,
      row.orderName,
      row.customerEmail,
      row.childName,
      row.childAge,
      row.favoriteColor,
      row.favoriteTheme,
      row.tier,
      row.status,
      row.driveLink || "",
      row.errorMessage || "",
    ],
  ];

  await sheets.spreadsheets.values.append({
    spreadsheetId,
    range: `${SHEET_TAB}!A:K`,
    valueInputOption: "USER_ENTERED",
    insertDataOption: "INSERT_ROWS",
    requestBody: { values },
  });
}
