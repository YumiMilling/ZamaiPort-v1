const { JWT } = require('google-auth-library');

const PEOPLE_API = 'https://people.googleapis.com/v1';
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
    scopes: ['https://www.googleapis.com/auth/contacts.readonly'],
    subject: USER_EMAIL,
  });
  const { token } = await client.getAccessToken();
  return token;
}

async function searchContacts(query, pageSize = 10) {
  const token = await getAccessToken();
  const params = new URLSearchParams({
    query,
    pageSize: String(pageSize),
    readMask: 'names,emailAddresses,phoneNumbers,organizations',
  });

  const res = await fetch(`${PEOPLE_API}/people:searchContacts?${params}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await res.json();
  if (data.error) throw new Error(data.error.message);

  return (data.results || []).map((r) => {
    const person = r.person || {};
    const name = person.names?.[0]?.displayName || '';
    const email = person.emailAddresses?.[0]?.value || '';
    const phone = person.phoneNumbers?.[0]?.value || '';
    const org = person.organizations?.[0]?.name || '';
    const title = person.organizations?.[0]?.title || '';
    return { name, email, phone, org, title };
  }).filter((c) => c.email || c.name);
}

async function listContacts(pageSize = 50) {
  const token = await getAccessToken();
  const params = new URLSearchParams({
    pageSize: String(pageSize),
    personFields: 'names,emailAddresses,phoneNumbers,organizations',
    sortOrder: 'LAST_NAME_ASCENDING',
  });

  const res = await fetch(`${PEOPLE_API}/people/me/connections?${params}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await res.json();
  if (data.error) throw new Error(data.error.message);

  return (data.connections || []).map((person) => {
    const name = person.names?.[0]?.displayName || '';
    const email = person.emailAddresses?.[0]?.value || '';
    const phone = person.phoneNumbers?.[0]?.value || '';
    const org = person.organizations?.[0]?.name || '';
    const title = person.organizations?.[0]?.title || '';
    return { name, email, phone, org, title };
  }).filter((c) => c.email || c.name);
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
    const { action, query, pageSize } = JSON.parse(event.body || '{}');

    if (action === 'search' && query) {
      const contacts = await searchContacts(query, pageSize || 10);
      return { statusCode: 200, headers, body: JSON.stringify({ contacts }) };
    }

    // Default: list all contacts
    const contacts = await listContacts(pageSize || 50);
    return { statusCode: 200, headers, body: JSON.stringify({ contacts }) };
  } catch (err) {
    return { statusCode: 500, headers, body: JSON.stringify({ error: err.message }) };
  }
};
