const { JWT } = require('google-auth-library');

const GMAIL_API = 'https://gmail.googleapis.com/gmail/v1/users/me';
const USER_EMAIL = 'chris@zamai.pro';

async function getAccessToken() {
  let raw = process.env.GOOGLE_SERVICE_ACCOUNT;
  // Handle Netlify wrapping the value in extra quotes
  if (raw.startsWith('"') || raw.startsWith("'")) {
    raw = raw.slice(1, -1).replace(/\\n/g, '\n').replace(/\\"/g, '"');
  }
  const credentials = JSON.parse(raw);
  const client = new JWT({
    email: credentials.client_email,
    key: credentials.private_key,
    scopes: ['https://www.googleapis.com/auth/gmail.send', 'https://www.googleapis.com/auth/gmail.readonly'],
    subject: USER_EMAIL,
  });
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
  const data = await res.json();
  if (data.error) {
    throw new Error(data.error.message || JSON.stringify(data.error));
  }
  return data;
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
  const footer = `
<br><br>
<div style="border-top: 1px solid #D0CFCC; padding-top: 16px; margin-top: 24px; font-family: 'DM Sans', Arial, sans-serif; font-size: 13px; color: #6B6862;">
  <p style="margin: 0 0 4px; font-family: 'Plus Jakarta Sans', Arial, sans-serif; font-weight: 700; font-size: 15px; color: #1A1918;">
    Chris Lindinger
  </p>
  <p style="margin: 0 0 12px; color: #9A968F; font-size: 12px;">
    Founder · Zamai Solutions
  </p>
  <p style="margin: 0; font-size: 12px;">
    <a href="mailto:chris@zamai.pro" style="color: #14A0A3; text-decoration: none;">chris@zamai.pro</a><br>
    <a href="https://zamai.pro" style="color: #14A0A3; text-decoration: none;">zamai.pro</a>
  </p>
  <p style="margin: 12px 0 4px; font-size: 10px; color: #9A968F;">
    Batoka, Zambia
  </p>
  <p style="margin: 0; font-size: 11px; font-style: italic; color: #C8842F;">
    AI is here. We choose to use it to create good.
  </p>
</div>`;

  const raw = [
    `From: Chris Lindinger <${USER_EMAIL}>`,
    `To: ${to}`,
    `Subject: ${subject}`,
    'Content-Type: text/html; charset=utf-8',
    '',
    body + footer,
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
      return { statusCode: 200, headers, body: JSON.stringify({ success: true, messageId: result.id, threadId: result.threadId, labelIds: result.labelIds }) };
    }

    // Default: list emails
    const emails = await listEmails(maxResults || 10, query || '');
    return { statusCode: 200, headers, body: JSON.stringify({ emails }) };
  } catch (err) {
    return { statusCode: 500, headers, body: JSON.stringify({ error: err.message }) };
  }
};
