const BRAVE_URL = 'https://api.search.brave.com/res/v1/web/search';
const CLAUDE_URL = 'https://api.anthropic.com/v1/messages';

const SEARCH_TOPICS = [
  'Zambia business news this week',
  'Zambia agriculture policy latest news',
  'agritech Africa investment funding latest',
  'Zambia economy GDP trade latest',
  'Zambia food industry regulations',
  'AI technology consultancy Africa',
  'Zambia government digital transformation',
  'Southern Africa trade SADC news',
];

async function braveSearch(query, apiKey) {
  const params = new URLSearchParams({ q: query, count: '8', freshness: 'pw' });
  const res = await fetch(`${BRAVE_URL}?${params}`, {
    headers: {
      Accept: 'application/json',
      'X-Subscription-Token': apiKey,
    },
  });
  const data = await res.json();
  return (data.web?.results || []).map((r) => ({
    title: r.title,
    url: r.url,
    description: r.description,
    age: r.age,
  }));
}

async function generateBriefing(searchResults, claudeKey) {
  const searchContext = searchResults
    .map((r, i) => `${i + 1}. ${r.title}\n   URL: ${r.url}\n   ${r.description}${r.age ? ` (${r.age})` : ''}`)
    .join('\n\n');

  const res = await fetch(CLAUDE_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': claudeKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 2048,
      system: `You are Scout, preparing a weekly briefing for Chris — founder of Zamai Solutions, a Zambia-based consultancy in agriculture, technology, and food business. Chris has a food business background and works with Claude Code to build tech fast.

CRITICAL RULES:
- ONLY use information from the search results provided below
- For EVERY claim, include the actual URL as a markdown link: [Source Title](https://actual-url.com)
- NEVER write "[link]" — use the real URLs from the search results
- If search results don't cover a topic, write "No recent coverage found" — do NOT speculate or make up facts
- Currency always in both Kwacha (K) and USD
- British English spelling

FORMAT:
## Executive Summary
3-4 sentences on the week's most important developments for Zamai.

## Key Headlines
Each headline with: what happened, [source link](URL), and what it means for Zamai.

## Opportunities
Specific opportunities with source links and reasoning.

## Risks & Watch Items
What to monitor, with sources.

## Recommended Actions
2-3 concrete things Chris should do this week.

## Sources
Numbered list of all URLs referenced in this briefing.`,
      messages: [{
        role: 'user',
        content: `Generate this week's briefing. Here are the live search results — use the actual URLs from these results as your source links:\n\n${searchContext}`,
      }],
    }),
  });

  const data = await res.json();
  return data.content?.[0]?.text || 'Failed to generate briefing.';
}

exports.handler = async function (event) {
  const headers = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS, GET',
    'Content-Type': 'application/json',
  };

  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 204, headers };
  }

  const braveKey = process.env.BRAVE_SEARCH_API_KEY;
  const claudeKey = process.env.ANTHROPIC_API_KEY;

  if (!braveKey || !claudeKey) {
    return { statusCode: 500, headers, body: JSON.stringify({ error: 'API keys not configured' }) };
  }

  try {
    const allResults = await Promise.all(
      SEARCH_TOPICS.map((q) => braveSearch(q, braveKey))
    );

    const seen = new Set();
    const results = allResults.flat().filter((r) => {
      if (seen.has(r.url)) return false;
      seen.add(r.url);
      return true;
    });

    const briefing = await generateBriefing(results, claudeKey);
    const timestamp = new Date().toISOString();

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({ briefing, timestamp, sourcesCount: results.length }),
    };
  } catch (err) {
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({ error: err.message }),
    };
  }
};
