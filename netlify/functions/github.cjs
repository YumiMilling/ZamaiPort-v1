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

  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, headers, body: JSON.stringify({ error: 'Method not allowed' }) };
  }

  const token = process.env.GITHUB_TOKEN;
  if (!token) {
    return { statusCode: 500, headers, body: JSON.stringify({ error: 'GitHub token not configured. Add GITHUB_TOKEN to Netlify environment variables.' }) };
  }

  try {
    const { owner, repo, path, ref } = JSON.parse(event.body);

    if (!owner || !repo) {
      return { statusCode: 400, headers, body: JSON.stringify({ error: 'owner and repo are required' }) };
    }

    const apiPath = path && path !== '/' ? path : '';
    let url = `https://api.github.com/repos/${owner}/${repo}/contents/${apiPath}`;
    if (ref) url += `?ref=${ref}`;

    const response = await fetch(url, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/vnd.github.v3+json',
        'User-Agent': 'ZamaiPort',
      },
    });

    const data = await response.json();

    if (!response.ok) {
      return {
        statusCode: response.status,
        headers,
        body: JSON.stringify({ error: data.message || 'GitHub API error' }),
      };
    }

    // If it's a directory listing, return simplified file list
    if (Array.isArray(data)) {
      const files = data.map((f) => ({
        name: f.name,
        path: f.path,
        type: f.type,
        size: f.size,
      }));
      return { statusCode: 200, headers, body: JSON.stringify({ type: 'directory', files }) };
    }

    // If it's a file, decode content
    if (data.content) {
      const content = Buffer.from(data.content, 'base64').toString('utf-8');
      return {
        statusCode: 200,
        headers,
        body: JSON.stringify({ type: 'file', path: data.path, content, size: data.size }),
      };
    }

    return { statusCode: 200, headers, body: JSON.stringify(data) };
  } catch (err) {
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({ error: err.message }),
    };
  }
};
