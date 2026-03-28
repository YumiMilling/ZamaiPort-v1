const { JWT } = require('google-auth-library');

const CAL_API = 'https://www.googleapis.com/calendar/v3';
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
    scopes: ['https://www.googleapis.com/auth/calendar'],
    subject: USER_EMAIL,
  });
  const { token } = await client.getAccessToken();
  return token;
}

async function calFetch(path, options = {}) {
  const token = await getAccessToken();
  const res = await fetch(`${CAL_API}${path}`, {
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

async function listEvents(maxResults = 10, timeMin) {
  const now = timeMin || new Date().toISOString();
  const params = new URLSearchParams({
    maxResults: String(maxResults),
    timeMin: now,
    singleEvents: 'true',
    orderBy: 'startTime',
  });

  const data = await calFetch(`/calendars/primary/events?${params}`);
  return (data.items || []).map((e) => ({
    id: e.id,
    summary: e.summary || '(No title)',
    start: e.start?.dateTime || e.start?.date || '',
    end: e.end?.dateTime || e.end?.date || '',
    location: e.location || '',
    description: e.description || '',
    attendees: (e.attendees || []).map((a) => a.email),
    hangoutLink: e.hangoutLink || '',
  }));
}

async function createEvent(summary, start, end, description, attendees, location) {
  const event = {
    summary,
    start: { dateTime: start, timeZone: 'Africa/Lusaka' },
    end: { dateTime: end, timeZone: 'Africa/Lusaka' },
  };
  if (description) event.description = description;
  if (location) event.location = location;
  if (attendees?.length) {
    event.attendees = attendees.map((email) => ({ email }));
    event.sendUpdates = 'all';
  }

  return calFetch('/calendars/primary/events', {
    method: 'POST',
    body: JSON.stringify(event),
  });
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

    if (body.action === 'create') {
      const result = await createEvent(
        body.summary, body.start, body.end,
        body.description, body.attendees, body.location
      );
      return { statusCode: 200, headers, body: JSON.stringify({ success: true, eventId: result.id, htmlLink: result.htmlLink }) };
    }

    // Default: list upcoming events
    const events = await listEvents(body.maxResults || 10, body.timeMin);
    return { statusCode: 200, headers, body: JSON.stringify({ events }) };
  } catch (err) {
    return { statusCode: 500, headers, body: JSON.stringify({ error: err.message }) };
  }
};
