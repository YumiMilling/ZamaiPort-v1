const { JWT } = require('google-auth-library');

const SHEETS_API = 'https://sheets.googleapis.com/v4/spreadsheets';
const USER_EMAIL = 'chris@zamai.pro';

async function getAccessToken() {
  let raw = process.env.GOOGLE_SERVICE_ACCOUNT;
  if (raw.startsWith('"') || raw.startsWith("'")) {
    raw = raw.slice(1, -1).replace(/\\n/g, '\n').replace(/\\"/g, '"');
  }
  const credentials = JSON.parse(raw);
  const client = new JWT({
    email: credentials.client_email,
    key: credentials.private_key,
    scopes: ['https://www.googleapis.com/auth/spreadsheets'],
    subject: USER_EMAIL,
  });
  const { token } = await client.getAccessToken();
  return token;
}

async function sheetsFetch(path, options = {}) {
  const token = await getAccessToken();
  const res = await fetch(`${SHEETS_API}${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...options.headers,
    },
  });
  const data = await res.json();
  if (data.error) throw new Error(data.error.message);
  return data;
}

async function readSheet(spreadsheetId, range = 'Sheet1') {
  const data = await sheetsFetch(`/${spreadsheetId}/values/${encodeURIComponent(range)}`);
  return {
    range: data.range,
    values: data.values || [],
  };
}

async function writeSheet(spreadsheetId, range, values) {
  const data = await sheetsFetch(
    `/${spreadsheetId}/values/${encodeURIComponent(range)}?valueInputOption=USER_ENTERED`,
    {
      method: 'PUT',
      body: JSON.stringify({ values }),
    }
  );
  return data;
}

async function appendSheet(spreadsheetId, range, values) {
  const data = await sheetsFetch(
    `/${spreadsheetId}/values/${encodeURIComponent(range)}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
    {
      method: 'POST',
      body: JSON.stringify({ values }),
    }
  );
  return data;
}

async function getMetadata(spreadsheetId) {
  const data = await sheetsFetch(`/${spreadsheetId}?fields=properties.title,sheets.properties`);
  return {
    title: data.properties?.title,
    sheets: (data.sheets || []).map((s) => ({
      title: s.properties?.title,
      index: s.properties?.index,
      rowCount: s.properties?.gridProperties?.rowCount,
      colCount: s.properties?.gridProperties?.columnCount,
    })),
  };
}

exports.handler = async function (event) {
  const headers = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Content-Type': 'application/json',
  };

  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 204, headers };
  }

  if (!process.env.GOOGLE_SERVICE_ACCOUNT) {
    return { statusCode: 500, headers, body: JSON.stringify({ error: 'Google service account not configured' }) };
  }

  try {
    const body = JSON.parse(event.body || '{}');
    const { action, spreadsheetId, range, values } = body;

    if (!spreadsheetId) {
      return { statusCode: 400, headers, body: JSON.stringify({ error: 'spreadsheetId is required' }) };
    }

    if (action === 'read') {
      const result = await readSheet(spreadsheetId, range);
      return { statusCode: 200, headers, body: JSON.stringify(result) };
    }

    if (action === 'write' && values) {
      const result = await writeSheet(spreadsheetId, range, values);
      return { statusCode: 200, headers, body: JSON.stringify({ success: true, updatedRange: result.updatedRange }) };
    }

    if (action === 'append' && values) {
      const result = await appendSheet(spreadsheetId, range, values);
      return { statusCode: 200, headers, body: JSON.stringify({ success: true, updatedRange: result.updates?.updatedRange }) };
    }

    // Default: get metadata
    const meta = await getMetadata(spreadsheetId);
    return { statusCode: 200, headers, body: JSON.stringify(meta) };
  } catch (err) {
    return { statusCode: 500, headers, body: JSON.stringify({ error: err.message }) };
  }
};
