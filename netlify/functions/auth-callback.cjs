const crypto = require('crypto');

const ALLOWED_EMAILS = ['chris@zamai.pro'];
const TOKEN_SECRET = process.env.ANTHROPIC_API_KEY; // reuse as HMAC secret
const TOKEN_MAX_AGE = 7 * 24 * 60 * 60; // 7 days in seconds

function createToken(email) {
  const payload = JSON.stringify({ email, exp: Math.floor(Date.now() / 1000) + TOKEN_MAX_AGE });
  const encoded = Buffer.from(payload).toString('base64url');
  const sig = crypto.createHmac('sha256', TOKEN_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

exports.handler = async function (event) {
  const code = event.queryStringParameters?.code;
  if (!code) {
    return { statusCode: 400, body: 'Missing authorization code' };
  }

  const clientId = process.env.GOOGLE_OAUTH_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_OAUTH_CLIENT_SECRET;
  const redirectUri = `${process.env.URL || 'https://zamaiport.netlify.app'}/.netlify/functions/auth-callback`;

  try {
    // Exchange code for tokens
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
      }),
    });

    const tokenData = await tokenRes.json();
    if (!tokenData.access_token) {
      return { statusCode: 401, body: 'Failed to authenticate with Google' };
    }

    // Get user info
    const userRes = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });
    const user = await userRes.json();

    // Check if allowed
    if (!ALLOWED_EMAILS.includes(user.email)) {
      return {
        statusCode: 403,
        headers: { 'Content-Type': 'text/html' },
        body: `<html><body style="font-family:sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;background:#FAFAF8;">
          <div style="text-align:center;">
            <h2>Access Denied</h2>
            <p>${user.email} is not authorised to access ZamaiPort.</p>
            <a href="/" style="color:#14A0A3;">Go back</a>
          </div></body></html>`,
      };
    }

    // Create session token
    const token = createToken(user.email);

    // Redirect to app with token in cookie
    return {
      statusCode: 302,
      headers: {
        Location: '/',
        'Set-Cookie': `zamai_auth=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${TOKEN_MAX_AGE}`,
      },
    };
  } catch (err) {
    return { statusCode: 500, body: `Authentication error: ${err.message}` };
  }
};
