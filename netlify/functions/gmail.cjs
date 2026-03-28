const { GoogleAuth } = require('google-auth-library');

const GMAIL_API = 'https://gmail.googleapis.com/gmail/v1/users/me';
const USER_EMAIL = 'chris@zamai.pro';

let cachedAuth = null;

async function getAccessToken() {
  if (!cachedAuth) {
    const credentials = JSON.parse(process.env.GOOGLE_SERVICE_ACCOUNT);
    const auth = new GoogleAuth({
      credentials,
      scopes: ['https://www.googleapis.com/auth/gmail.send', 'https://www.googleapis.com/auth/gmail.readonly'],
      clientOptions: { subject: USER_EMAIL },
    });
    cachedAuth = auth;
  }
  const client = await cachedAuth.getClient();
  const { token } = await client.getAccessToken();
  return token;
}

async function gmailFetch(path, options = {}) {
  const token = await getAccessToken();
  const res = await fetch(`${GMAIL_API}${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...options.headers,
    },
  });
  return res.json();
}

async function listEmails(maxResults = 10, query = '') {
  const params = new URLSearchParams({ maxResults: String(maxResults) });
  if (query) params.set('q', query);

  const list = await gmailFetch(`/messages?${params}`);
  if (!list.messages?.length) return [];

  const emails = await Promise.all(
    list.messages.slice(0, maxResults).map(async (msg) => {
      const detail = await gmailFetch(`/messages/${msg.id}?format=metadata&metadataHeaders=From&metadataHeaders=Subject&metadataHeaders=Date`);
      const headers = detail.payload?.headers || [];
      const get = (name) => headers.find((h) => h.name.toLowerCase() === name.toLowerCase())?.value || '';
      return {
        id: msg.id,
        subject: get('Subject'),
        from: get('From'),
        date: get('Date'),
        snippet: detail.snippet || '',
        unread: (detail.labelIds || []).includes('UNREAD'),
      };
    })
  );

  return emails;
}

async function sendEmail(to, subject, body) {
  const raw = [
    `From: Chris Lindinger <${USER_EMAIL}>`,
    `To: ${to}`,
    `Subject: ${subject}`,
    'Content-Type: text/html; charset=utf-8',
    '',
    body,
  ].join('\r\n');

  const encoded = Buffer.from(raw).toString('base64url');
  const result = await gmailFetch('/messages/send', {
    method: 'POST',
    body: JSON.stringify({ raw: encoded }),
  });

  return result;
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
    const { action, to, subject, body: emailBody, query, maxResults } = JSON.parse(event.body || '{}');

    if (action === 'send') {
      if (!to || !subject || !emailBody) {
        return { statusCode: 400, headers, body: JSON.stringify({ error: 'to, subject, and body are required' }) };
      }
      const result = await sendEmail(to, subject, emailBody);
      return { statusCode: 200, headers, body: JSON.stringify({ success: true, messageId: result.id }) };
    }

    // Default: list emails
    const emails = await listEmails(maxResults || 10, query || '');
    return { statusCode: 200, headers, body: JSON.stringify({ emails }) };
  } catch (err) {
    return { statusCode: 500, headers, body: JSON.stringify({ error: err.message }) };
  }
};
