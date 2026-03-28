const { JWT } = require('google-auth-library');

const DRIVE_API = 'https://www.googleapis.com/drive/v3';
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
    scopes: ['https://www.googleapis.com/auth/drive'],
    subject: USER_EMAIL,
  });
  const { token } = await client.getAccessToken();
  return token;
}

async function driveFetch(path, options = {}) {
  const token = await getAccessToken();
  const res = await fetch(`${DRIVE_API}${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      ...options.headers,
    },
  });
  return res;
}

async function listFiles(query = '', pageSize = 20) {
  let q = "trashed = false";
  if (query) q += ` and (name contains '${query}' or fullText contains '${query}')`;

  const params = new URLSearchParams({
    q,
    pageSize: String(pageSize),
    fields: 'files(id,name,mimeType,modifiedTime,size,webViewLink)',
    orderBy: 'modifiedTime desc',
  });

  const res = await driveFetch(`/files?${params}`);
  const data = await res.json();
  return data.files || [];
}

async function readFile(fileId) {
  // Get file metadata
  const metaRes = await driveFetch(`/files/${fileId}?fields=id,name,mimeType,size`);
  const meta = await metaRes.json();

  if (!meta.id) return { error: 'File not found' };

  // Google Docs/Sheets/Slides → export as text
  const googleTypes = {
    'application/vnd.google-apps.document': 'text/plain',
    'application/vnd.google-apps.spreadsheet': 'text/csv',
    'application/vnd.google-apps.presentation': 'text/plain',
  };

  let content;
  if (googleTypes[meta.mimeType]) {
    const exportRes = await driveFetch(`/files/${fileId}/export?mimeType=${encodeURIComponent(googleTypes[meta.mimeType])}`);
    content = await exportRes.text();
  } else if (meta.mimeType?.startsWith('text/') || ['application/json', 'application/xml', 'application/javascript'].includes(meta.mimeType)) {
    const dlRes = await driveFetch(`/files/${fileId}?alt=media`);
    content = await dlRes.text();
  } else {
    return { id: meta.id, name: meta.name, mimeType: meta.mimeType, content: `(Binary file — cannot display. View at: https://drive.google.com/file/d/${fileId})` };
  }

  // Truncate large files
  if (content.length > 20000) {
    content = content.slice(0, 20000) + '\n\n... (truncated)';
  }

  return { id: meta.id, name: meta.name, mimeType: meta.mimeType, content };
}

async function createFile(name, content, mimeType = 'text/plain', folderId = null) {
  const metadata = { name, mimeType: 'application/vnd.google-apps.document' };
  if (folderId) metadata.parents = [folderId];

  // Create as Google Doc with content
  const boundary = '---zamaiport';
  const body = [
    `--${boundary}`,
    'Content-Type: application/json; charset=UTF-8',
    '',
    JSON.stringify(metadata),
    `--${boundary}`,
    `Content-Type: ${mimeType}`,
    '',
    content,
    `--${boundary}--`,
  ].join('\r\n');

  const token = await getAccessToken();
  const res = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': `multipart/related; boundary=${boundary}`,
    },
    body,
  });

  return res.json();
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
    const { action, fileId, query, name, content, mimeType, folderId } = JSON.parse(event.body || '{}');

    if (action === 'read' && fileId) {
      const file = await readFile(fileId);
      return { statusCode: 200, headers, body: JSON.stringify(file) };
    }

    if (action === 'create' && name && content) {
      const file = await createFile(name, content, mimeType, folderId);
      return { statusCode: 200, headers, body: JSON.stringify(file) };
    }

    // Default: list files
    const files = await listFiles(query || '');
    return { statusCode: 200, headers, body: JSON.stringify({ files }) };
  } catch (err) {
    return { statusCode: 500, headers, body: JSON.stringify({ error: err.message }) };
  }
};
