const https = require('https');

exports.handler = async function(event) {
  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 200, headers: corsHeaders(), body: '' };
  }

  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, headers: corsHeaders(), body: 'Method not allowed' };
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return {
      statusCode: 500,
      headers: corsHeaders(),
      body: JSON.stringify({ error: { message: 'ANTHROPIC_API_KEY not configured' } })
    };
  }

  try {
    const reqBody = JSON.parse(event.body);
    const isStream = reqBody.stream === true;

    const payload = JSON.stringify({
      model: reqBody.model || 'claude-sonnet-4-6',
      max_tokens: reqBody.max_tokens || 1024,
      system: reqBody.system || '',
      messages: reqBody.messages || [],
      stream: isStream
    });

    const result = await makeRequest(payload, apiKey);

    return {
      statusCode: result.statusCode,
      headers: isStream ? streamHeaders() : corsHeaders(),
      body: result.body
    };

  } catch (error) {
    return {
      statusCode: 500,
      headers: corsHeaders(),
      body: JSON.stringify({ error: { message: 'Function error: ' + error.message } })
    };
  }
};

function makeRequest(payload, apiKey) {
  return new Promise(function(resolve, reject) {
    const req = https.request({
      hostname: 'api.anthropic.com',
      port: 443,
      path: '/v1/messages',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        'Content-Length': Buffer.byteLength(payload)
      }
    }, function(res) {
      let body = '';
      res.on('data', function(chunk) { body += chunk; });
      res.on('end', function() {
        resolve({ statusCode: res.statusCode, body: body });
      });
    });

    req.on('error', reject);
    req.write(payload);
    req.end();
  });
}

function corsHeaders() {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Content-Type': 'application/json'
  };
}

function streamHeaders() {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache'
  };
}
