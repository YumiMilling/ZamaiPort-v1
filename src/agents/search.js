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
  const cleaned = message
    .replace(/https?:\/\/\S+/g, '')
    .replace(/[^\w\s.,?!-]/g, ' ')
    .trim();

  if (cleaned.length < 10) return [];

  const queries = [cleaned.slice(0, 200)];

  if (!/zambi/i.test(cleaned)) {
    queries.push(`${cleaned.slice(0, 100)} Zambia`.trim());
  }

  return queries;
}

/**
 * Check if a message is a briefing request.
 */
export function isBriefingRequest(message) {
  return /weekly briefing|briefing for zamai/i.test(message);
}

/**
 * Generate targeted search queries for the weekly briefing.
 * More queries, more specific to Zamai's business areas.
 */
export function generateBriefingQueries() {
  return [
    'Zambia business news this week',
    'Zambia agriculture policy latest news',
    'agritech Africa investment funding latest',
    'Zambia economy GDP trade latest',
    'Zambia food industry regulations',
    'AI technology consultancy Africa',
    'Zambia government digital transformation',
    'Southern Africa trade SADC news',
  ];
}
