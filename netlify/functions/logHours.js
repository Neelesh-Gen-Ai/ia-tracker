// netlify/functions/logHours.js
const { google } = require("googleapis");

exports.handler = async function (event, context) {
  try {
    // Accept either env name (backwards compatible)
    const CLIENT_EMAIL = process.env.GOOGLE_CLIENT_EMAIL;
    let PRIVATE_KEY = process.env.GOOGLE_PRIVATE_KEY;
    const SPREADSHEET_ID = process.env.SPREADSHEET_ID || process.env.GOOGLE_SHEET_ID || process.env.GOOGLE_SPREADSHEET_ID;

    // Basic validation
    if (!CLIENT_EMAIL) {
      return { statusCode: 500, body: JSON.stringify({ error: "Missing env: GOOGLE_CLIENT_EMAIL" }) };
    }
    if (!PRIVATE_KEY) {
      return { statusCode: 500, body: JSON.stringify({ error: "Missing env: GOOGLE_PRIVATE_KEY" }) };
    }
    if (!SPREADSHEET_ID) {
      return { statusCode: 500, body: JSON.stringify({ error: "Missing env: SPREADSHEET_ID (or GOOGLE_SHEET_ID)" }) };
    }

    // Fix escaped newlines if the key was stored with \n
    PRIVATE_KEY = PRIVATE_KEY.replace(/\\n/g, "\n");

    // Create JWT client and authorize explicitly (so we see auth errors early)
    const jwtClient = new google.auth.JWT(
      CLIENT_EMAIL,
      null,
      PRIVATE_KEY,
      [
        "https://www.googleapis.com/auth/spreadsheets",
        "https://www.googleapis.com/auth/drive"
      ]
    );

    // Authorize the client (important for clear error messages)
    await jwtClient.authorize();

    const sheets = google.sheets({ version: "v4", auth: jwtClient });

    // Standardize sheet name: use the exact sheet tab name from your screenshot "IA-Logs"
    const SHEET_RANGE = "IA-Logs!A:D";

    if (event.httpMethod === "GET") {
      const response = await sheets.spreadsheets.values.get({
        spreadsheetId: SPREADSHEET_ID,
        range: SHEET_RANGE,
      });

      return {
        statusCode: 200,
        body: JSON.stringify({ values: response.data.values || [] }),
      };
    }

    if (event.httpMethod === "POST") {
      const body = event.body ? JSON.parse(event.body) : {};
      const agent = body.agent || body.user || "";
      const status = body.status || "";
      const rawPayload = body.rawPayload !== undefined ? body.rawPayload : body.raw || body;

      const newRow = [
        new Date().toISOString(),
        agent,
        status,
        typeof rawPayload === "string" ? rawPayload : JSON.stringify(rawPayload)
      ];

      await sheets.spreadsheets.values.append({
        spreadsheetId: SPREADSHEET_ID,
        range: SHEET_RANGE,
        valueInputOption: "USER_ENTERED",
        requestBody: { values: [newRow] },
      });

      return {
        statusCode: 200,
        body: JSON.stringify({ message: "Row added successfully ✅" }),
      };
    }

    return {
      statusCode: 405,
      body: JSON.stringify({ error: "Method not allowed" }),
    };
  } catch (error) {
    // Include stack for debugging (Netlify logs are private)
    console.error("ERROR in logHours:", error && error.stack ? error.stack : error);
    return {
      statusCode: 500,
      body: JSON.stringify({ error: error.message || String(error) }),
    };
  }
};
