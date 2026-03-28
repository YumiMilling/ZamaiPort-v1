const SEARCH_API = '/.netlify/functions/search';

/**
 * Search the web via Brave Search API.
 * Returns formatted search results as a string for injection into agent context.
 */
export async function webSearch(query, count = 5) {
  const res = await fetch(SEARCH_API, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, count }),
  });

  const text = await res.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    return null;
  }

  if (data.error || !data.results?.length) return null;

  const formatted = data.results.map((r, i) => {
    let entry = `${i + 1}. **${r.title}**\n   ${r.url}\n   ${r.description}`;
    if (r.age) entry += ` (${r.age})`;
    return entry;
  }).join('\n\n');

  return `## Web Search Results for: "${query}"\n\n${formatted}`;
}

/**
 * Generate search queries from a user message.
 * Extracts the core research intent and creates 1-2 targeted queries.
 */
export function generateSearchQueries(message) {
  // Clean up the message for search
  const cleaned = message
    .replace(/https?:\/\/\S+/g, '') // Remove URLs
    .replace(/[^\w\s.,?!-]/g, ' ')  // Remove special chars
    .trim();

  if (cleaned.length < 10) return [];

  const queries = [cleaned.slice(0, 200)]; // Main query (truncated)

  // If the message asks about Zambia specifically, add a Zambia-focused query
  if (!/zambi/i.test(cleaned)) {
    queries.push(`${cleaned.slice(0, 100)} Zambia`.trim());
  }

  return queries;
}
