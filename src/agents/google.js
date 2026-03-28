const GMAIL_API = '/.netlify/functions/gmail';
const DRIVE_API = '/.netlify/functions/gdrive';
const CONTACTS_API = '/.netlify/functions/contacts';
const CALENDAR_API = '/.netlify/functions/calendar';
const SHEETS_API = '/.netlify/functions/sheets';

// --- Gmail ---

export async function fetchInbox(maxResults = 10, query = '') {
  const res = await fetch(GMAIL_API, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'list', maxResults, query }),
  });
  const data = await res.json();
  if (data.error) return null;

  if (!data.emails?.length) return 'No emails found.';

  const formatted = data.emails.map((e, i) => {
    const status = e.unread ? '📩' : '📧';
    return `${status} **${e.subject || '(no subject)'}**\n   From: ${e.from}\n   ${e.snippet}\n   _${e.date}_`;
  }).join('\n\n');

  return `## Inbox (${data.emails.length} recent emails)\n\n${formatted}`;
}

export async function sendEmail(to, subject, body) {
  const res = await fetch(GMAIL_API, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'send', to, subject, body }),
  });
  const data = await res.json();
  if (data.error) throw new Error(data.error);
  if (!data.success) throw new Error('Failed to send email');
  return data;
}

// --- Drive ---

export async function listDriveFiles(query = '') {
  const res = await fetch(DRIVE_API, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'list', query }),
  });
  const data = await res.json();
  if (data.error) return null;

  if (!data.files?.length) return 'No files found in Drive.';

  const formatted = data.files.map((f) => {
    const icon = f.mimeType?.includes('folder') ? '📁' : '📄';
    const date = new Date(f.modifiedTime).toLocaleDateString('en-GB');
    return `${icon} **${f.name}** — ${date}\n   [Open](${f.webViewLink})`;
  }).join('\n\n');

  return `## Google Drive Files\n\n${formatted}`;
}

export async function readDriveFile(fileId) {
  const res = await fetch(DRIVE_API, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'read', fileId }),
  });
  const data = await res.json();
  if (data.error) return null;

  return `## File: ${data.name}\n\n${data.content}`;
}

export async function saveToDrive(name, content) {
  const res = await fetch(DRIVE_API, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'create', name, content, mimeType: 'text/html' }),
  });
  return res.json();
}

// --- Detection ---

export function detectEmailRequest(message) {
  return /\b(check|read|show|summarise|summarize|inbox|email|mail)\b.*\b(inbox|email|mail|messages)\b/i.test(message)
    || /\b(inbox|unread)\b/i.test(message);
}

export function detectSendEmail(message) {
  return /\b(send|email|mail)\b.*\b(to|this)\b/i.test(message)
    && /\b(send|draft|compose)\b/i.test(message);
}

export function detectDriveRequest(message) {
  return /\b(drive|files|documents|docs|sheets|folder)\b/i.test(message)
    && /\b(list|show|find|search|open|read|check|what)\b/i.test(message);
}

export function detectSaveToDrive(message) {
  return /\b(save|store|upload|put)\b.*\b(drive|docs|document)\b/i.test(message);
}

// --- Contacts ---

export async function searchContacts(query) {
  const res = await fetch(CONTACTS_API, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'search', query }),
  });
  const data = await res.json();
  if (data.error) return [];
  return data.contacts || [];
}

export async function listAllContacts() {
  const res = await fetch(CONTACTS_API, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'list', pageSize: 100 }),
  });
  const data = await res.json();
  if (data.error) return [];
  return data.contacts || [];
}

// --- Calendar ---

export async function fetchCalendar(maxResults = 10) {
  const res = await fetch(CALENDAR_API, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ maxResults }),
  });
  const data = await res.json();
  if (data.error) return null;
  if (!data.events?.length) return 'No upcoming events.';

  const formatted = data.events.map((e) => {
    const start = new Date(e.start).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
    const attendees = e.attendees?.length ? ` · ${e.attendees.join(', ')}` : '';
    const location = e.location ? ` · ${e.location}` : '';
    return `- **${e.summary}** — ${start}${location}${attendees}`;
  }).join('\n');

  return `## Upcoming Events\n\n${formatted}`;
}

export function detectCalendarRequest(message) {
  return /\b(calendar|schedule|events|meetings|agenda|what.s on|upcoming)\b/i.test(message);
}

// --- Sheets ---

export async function readSheet(spreadsheetId, range) {
  const res = await fetch(SHEETS_API, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'read', spreadsheetId, range }),
  });
  return res.json();
}
