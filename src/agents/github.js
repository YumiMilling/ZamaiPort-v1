const GITHUB_API = '/.netlify/functions/github';

/**
 * Parse a GitHub URL into owner/repo/path components.
 * Supports: https://github.com/owner/repo, owner/repo, with optional .git suffix
 */
export function parseGitHubURL(input) {
  // Clean up
  const cleaned = input.trim().replace(/\.git$/, '');

  // Full URL: https://github.com/owner/repo/tree/branch/path or /blob/branch/path
  const urlMatch = cleaned.match(
    /github\.com\/([^/]+)\/([^/]+?)(?:\/(tree|blob)\/([^/]+)\/?(.*?))?$/
  );
  if (urlMatch) {
    return {
      owner: urlMatch[1],
      repo: urlMatch[2],
      ref: urlMatch[4] || undefined,
      path: urlMatch[5] || '/',
    };
  }

  // Short form: owner/repo or owner/repo/path
  const shortMatch = cleaned.match(/^([^/]+)\/([^/]+?)(?:\/(.+))?$/);
  if (shortMatch) {
    return {
      owner: shortMatch[1],
      repo: shortMatch[2],
      path: shortMatch[3] || '/',
    };
  }

  return null;
}

/**
 * Detect GitHub URLs or owner/repo patterns in a message.
 */
export function detectGitHubRefs(message) {
  const patterns = [
    /https?:\/\/github\.com\/[^\s)]+/g,
    /\b([A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+)\b/g,
  ];

  // Prioritise full URLs
  const urlMatches = message.match(patterns[0]);
  if (urlMatches) {
    return urlMatches.map(parseGitHubURL).filter(Boolean);
  }

  return [];
}

/**
 * Fetch a directory listing or file contents from GitHub via our Netlify function.
 */
async function fetchGitHub(params) {
  const res = await fetch(GITHUB_API, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });

  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(`GitHub API returned invalid response (${res.status})`);
  }
}

/**
 * Fetch repo context: directory listing + key files (README, package.json, etc.)
 * Returns a formatted string that can be injected into the agent prompt.
 */
export async function fetchRepoContext(parsed) {
  const { owner, repo, path, ref } = parsed;
  const parts = [`## Repository: ${owner}/${repo}\n`];

  try {
    // Get directory listing
    const listing = await fetchGitHub({ owner, repo, path, ref });

    if (listing.error) {
      return `Could not access ${owner}/${repo}: ${listing.error}`;
    }

    if (listing.type === 'file') {
      parts.push(`### File: ${listing.path}\n`);
      // Truncate very large files
      const content = listing.content.length > 15000
        ? listing.content.slice(0, 15000) + '\n\n... (truncated, file too large)'
        : listing.content;
      parts.push('```\n' + content + '\n```');
      return parts.join('\n');
    }

    if (listing.type === 'directory' && listing.files) {
      parts.push('### Structure\n');
      parts.push('```');
      listing.files.forEach((f) => {
        const icon = f.type === 'dir' ? '📁' : '📄';
        parts.push(`${icon} ${f.path}`);
      });
      parts.push('```\n');

      // Auto-fetch key files for context
      const keyFiles = ['README.md', 'readme.md', 'package.json', 'requirements.txt', 'Cargo.toml', 'go.mod'];
      const found = listing.files.filter((f) => keyFiles.includes(f.name));

      for (const file of found.slice(0, 3)) {
        try {
          const fileData = await fetchGitHub({ owner, repo, path: file.path, ref });
          if (fileData.type === 'file' && fileData.content) {
            const content = fileData.content.length > 5000
              ? fileData.content.slice(0, 5000) + '\n... (truncated)'
              : fileData.content;
            parts.push(`### ${file.name}\n`);
            parts.push('```\n' + content + '\n```\n');
          }
        } catch {
          // Skip files that fail
        }
      }
    }
  } catch (err) {
    return `Could not access ${owner}/${repo}: ${err.message}`;
  }

  return parts.join('\n');
}
