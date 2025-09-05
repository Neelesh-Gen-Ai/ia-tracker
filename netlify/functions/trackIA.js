// netlify/functions/trackIA.js
const { google } = require('googleapis');

exports.handler = async function(event) {
  try {
    const CLIENT_EMAIL = process.env.GOOGLE_CLIENT_EMAIL;
    let PRIVATE_KEY = process.env.GOOGLE_PRIVATE_KEY;
    const SPREADSHEET_ID = process.env.SPREADSHEET_ID || process.env.GOOGLE_SHEET_ID || process.env.GOOGLE_SPREADSHEET_ID;

    if (!CLIENT_EMAIL) return { statusCode: 500, body: JSON.stringify({ error: 'Missing GOOGLE_CLIENT_EMAIL' }) };
    if (!PRIVATE_KEY) return { statusCode: 500, body: JSON.stringify({ error: 'Missing GOOGLE_PRIVATE_KEY' }) };
    if (!SPREADSHEET_ID) return { statusCode: 500, body: JSON.stringify({ error: 'Missing SPREADSHEET_ID' }) };

    // fix newline encoding if Netlify stored \n
    PRIVATE_KEY = PRIVATE_KEY.replace(/\\n/g, '\n');

    const jwtClient = new google.auth.JWT(
      CLIENT_EMAIL,
      null,
      PRIVATE_KEY,
      ['https://www.googleapis.com/auth/spreadsheets']
    );
    await jwtClient.authorize();

    const sheets = google.sheets({ version: 'v4', auth: jwtClient });

    // Parse query string (GET)
    const qs = event.queryStringParameters || {};
    const status = (qs.status || '').toString().trim().toUpperCase();
    const agent = (qs.agent || process.env.AGENT_NAME || 'neel').toString();

    if (!status) {
      return { statusCode: 400, body: JSON.stringify({ error: 'Missing ?status=ON or ?status=OFF' }) };
    }

    // Change this if your sheet tab name is different (IA-Tracker or IA-Logs)
    const SHEET_RANGE = 'IA-Tracker!A:C';

    const row = [ new Date().toISOString(), agent, status ];

    await sheets.spreadsheets.values.append({
      spreadsheetId: SPREADSHEET_ID,
      range: SHEET_RANGE,
      valueInputOption: 'USER_ENTERED',
      requestBody: { values: [row] }
    });

    return {
      statusCode: 200,
      body: JSON.stringify({ ok: true, message: `Logged ${status} for ${agent}` })
    };
  } catch (err) {
    console.error('ERROR trackIA:', err && err.stack ? err.stack : err);
    return { statusCode: 500, body: JSON.stringify({ error: err.message || String(err) }) };
  }
};
