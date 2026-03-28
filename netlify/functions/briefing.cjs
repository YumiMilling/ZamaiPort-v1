const BRAVE_URL = 'https://api.search.brave.com/res/v1/web/search';
const CLAUDE_URL = 'https://api.anthropic.com/v1/messages';

// Search topics relevant to Zamai Solutions
const SEARCH_TOPICS = [
  'Zambia business news this week',
  'Zambia agriculture technology policy 2024 2025',
  'digital agriculture Africa funding',
  'Zambia government policy food agriculture',
  'AI technology Africa business',
  'Zambia economy trade',
];

async function braveSearch(query, apiKey) {
  const params = new URLSearchParams({ q: query, count: '5' });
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
    .map((r, i) => `${i + 1}. **${r.title}**\n   ${r.url}\n   ${r.description}${r.age ? ` (${r.age})` : ''}`)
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
      system: `You are Scout, Zamai Solutions' research agent, preparing a weekly briefing for Chris — founder of Zamai Solutions, a Zambia-based consultancy in agriculture, technology, and food business.

Write a structured weekly briefing based on the live search results provided. Focus on:
1. What happened in Zambia this week that affects business
2. Agriculture & food sector developments
3. Technology & AI developments relevant to Zamai
4. Regional/global trends that could impact Zambian businesses
5. Opportunities Chris should look at

STYLE: British English. Lead with the most important item. Be specific — names, numbers, dates. Include source links. End with 2-3 recommended actions for Chris.`,
      messages: [{
        role: 'user',
        content: `Generate this week's briefing based on these live search results:\n\n${searchContext}`,
      }],
    }),
  });

  const data = await res.json();
  return data.content?.[0]?.text || 'Failed to generate briefing.';
}

// Scheduled function — runs weekly
exports.handler = async function (event) {
  const headers = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS, GET',
    'Content-Type': 'application/json',
  };

  // Also allow manual trigger via POST
  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 204, headers };
  }

  const braveKey = process.env.BRAVE_SEARCH_API_KEY;
  const claudeKey = process.env.ANTHROPIC_API_KEY;

  if (!braveKey || !claudeKey) {
    return { statusCode: 500, headers, body: JSON.stringify({ error: 'API keys not configured' }) };
  }

  try {
    // Search all topics in parallel
    const allResults = await Promise.all(
      SEARCH_TOPICS.map((q) => braveSearch(q, braveKey))
    );

    // Flatten and deduplicate by URL
    const seen = new Set();
    const results = allResults.flat().filter((r) => {
      if (seen.has(r.url)) return false;
      seen.add(r.url);
      return true;
    });

    // Generate briefing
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
