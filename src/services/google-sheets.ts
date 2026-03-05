import { google, sheets_v4 } from "googleapis";
import db from "#postgres/knex.js";
import env from "../config/env/env.js";

const SCOPES = ["https://www.googleapis.com/auth/spreadsheets"];
const SHEET_NAME = "stocks_coefs";

function getSpreadsheetIds() {
    try {
        const parsed = JSON.parse(env.GOOGLE_IDS || "[]");
        if (!Array.isArray(parsed)) {
            console.error("GOOGLE_IDS must be a JSON array");
            return [];
        }
        return parsed;
    } catch (err) {
        console.error("Invalid GOOGLE_IDS format:", err);
        return [];
    }
}

function getGoogleAuth() {
    try {
        const credentials = JSON.parse(env.GOOGLE_SERVICE_ACCOUNT_JSON || "{}");

        if (!credentials.client_email || !credentials.private_key) {
            console.error("Invalid GOOGLE_SERVICE_ACCOUNT_JSON");
            return null;
        }

        return new google.auth.JWT({
            email: credentials.client_email,
            key: credentials.private_key.replace(/\\n/g, "\n"),
            scopes: SCOPES,
        });
    } catch (err) {
        console.error("Google auth parse error:", err);
        return null;
    }
}

function safeISO(value: string) {
    if (!value) return "";
    try {
        return new Date(value).toISOString();
    } catch {
        return "";
    }
}

export async function updateGoogleSheets() {
    const spreadsheetIds = getSpreadsheetIds();
    if (!spreadsheetIds.length) {
        console.log("No Google Sheets IDs provided");
        return;
    }

    const auth = getGoogleAuth();
    if (!auth) return;

    const sheets = google.sheets({ version: "v4", auth });

    const today = new Date().toISOString().split("T")[0];

    const tariffs = await db("tariffs").where("date", today).orderBy("coefficient", "asc");

    if (!tariffs.length) {
        console.log("No tariffs found for today");
        return;
    }

    const values = [
        [
            "Warehouse Name",
            "Coefficient",
            "Box Delivery Base",
            "Box Delivery Liter",
            "Box Storage Base",
            "Box Storage Liter",
            "Next Box",
            "Till Box",
            "Last Updated",
        ],
        ...tariffs.map((t) => [
            t.warehouse_name,
            Number(t.coefficient),
            Number(t.box_delivery_base),
            Number(t.box_delivery_liter),
            Number(t.box_storage_base),
            Number(t.box_storage_liter),
            t.dt_next_box,
            t.dt_till_box,
            safeISO(t.last_updated),
        ]),
    ];

    for (const spreadsheetId of spreadsheetIds) {
        try {
            await ensureSheetExists(sheets, spreadsheetId, SHEET_NAME);

            await sheets.spreadsheets.values.update({
                spreadsheetId,
                range: `${SHEET_NAME}!A1`,
                valueInputOption: "RAW",
                requestBody: { values },
            });

            console.log(`Updated Google Sheet: ${spreadsheetId}`);
        } catch (err) {
            console.error(`Error updating spreadsheet ${spreadsheetId}:`, err);
        }
    }
}

export async function ensureSheetExists(sheets: sheets_v4.Sheets, spreadsheetId: string, sheetName: string): Promise<void> {
    const spreadsheet = await sheets.spreadsheets.get({
        spreadsheetId,
    });

    const exists = spreadsheet.data.sheets?.some((sheet) => sheet.properties?.title === sheetName);

    if (!exists) {
        await sheets.spreadsheets.batchUpdate({
            spreadsheetId,
            requestBody: {
                requests: [
                    {
                        addSheet: {
                            properties: {
                                title: sheetName,
                            },
                        },
                    },
                ],
            },
        });

        await new Promise((r) => setTimeout(r, 500));
    }
}
