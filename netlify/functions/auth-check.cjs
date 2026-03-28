const crypto = require('crypto');

const TOKEN_SECRET = process.env.ANTHROPIC_API_KEY;

function verifyToken(token) {
  try {
    const [encoded, sig] = token.split('.');
    const expectedSig = crypto.createHmac('sha256', TOKEN_SECRET).update(encoded).digest('base64url');
    if (sig !== expectedSig) return null;

    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString());
    if (payload.exp < Math.floor(Date.now() / 1000)) return null;

    return payload;
  } catch {
    return null;
  }
}

exports.handler = async function (event) {
  const headers = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type, Cookie',
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Content-Type': 'application/json',
  };

  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 204, headers };
  }

  // Parse cookie
  const cookies = event.headers?.cookie || '';
  const match = cookies.match(/zamai_auth=([^;]+)/);
  if (!match) {
    return { statusCode: 401, headers, body: JSON.stringify({ authenticated: false }) };
  }

  const payload = verifyToken(match[1]);
  if (!payload) {
    return { statusCode: 401, headers, body: JSON.stringify({ authenticated: false }) };
  }

  return { statusCode: 200, headers, body: JSON.stringify({ authenticated: true, email: payload.email }) };
};
