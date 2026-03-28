import { AGENTS, BRIDGE_SYSTEM_PROMPT } from './definitions';
import { detectGitHubRefs, fetchRepoContext } from './github';
import { webSearch, generateSearchQueries, isBriefingRequest, generateBriefingQueries } from './search';
import { detectEmailRequest, detectDriveRequest, detectCalendarRequest, fetchInbox, listDriveFiles, fetchCalendar } from './google';

const API_URL = '/.netlify/functions/chat';
const MAX_RETRIES = 3;
const RETRY_DELAYS = [2000, 4000, 8000];

function isRetryable(status) {
  return status === 502 || status === 503 || status === 504 || status === 429;
}

function sleep(ms, signal) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener('abort', () => { clearTimeout(timer); reject(new DOMException('Aborted', 'AbortError')); }, { once: true });
  });
}

async function callAPI(system, messages, maxTokens = 1024, signal, model) {
  let lastError;

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');

    try {
      const res = await fetch(API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ system, messages, max_tokens: maxTokens, model }),
        signal,
      });

      const text = await res.text();
      let data;
      try {
        data = JSON.parse(text);
      } catch {
        const err = new Error(
          res.ok
            ? 'Invalid response from server (not JSON)'
            : `Server returned ${res.status}: unable to reach API`
        );
        err.status = res.status;
        throw err;
      }

      if (!res.ok) {
        const err = new Error(data.error || `API request failed (${res.status})`);
        err.status = res.status;
        throw err;
      }

      return data.content?.[0]?.text || '';
    } catch (err) {
      if (err.name === 'AbortError') throw err;

      lastError = err;
      const shouldRetry = attempt < MAX_RETRIES && (
        err.name === 'TypeError' || // Network error (offline, DNS, etc.)
        isRetryable(err.status)
      );

      if (shouldRetry) {
        await sleep(RETRY_DELAYS[attempt], signal);
        continue;
      }

      throw err;
    }
  }

  throw lastError;
}

/**
 * Route a user message through Bridge to determine which agents to use.
 */
export async function routeMessage(userMessage, signal, model) {
  try {
    // Bridge routing always uses haiku for speed — the selected model is for agents
    const text = await callAPI(BRIDGE_SYSTEM_PROMPT, [
      { role: 'user', content: userMessage },
    ], 256, signal, 'claude-haiku-4-5-20251001');

    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      return { pipeline: ['scout'], reasoning: 'Fallback routing', initialAgent: 'scout', passthrough: true };
    }

    const routing = JSON.parse(jsonMatch[0]);

    routing.pipeline = routing.pipeline.filter((id) => AGENTS[id]);
    if (routing.pipeline.length === 0) {
      routing.pipeline = ['scout'];
      routing.initialAgent = 'scout';
    }

    return routing;
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    return { pipeline: ['scout'], reasoning: 'Routing error — defaulting to Scout', initialAgent: 'scout', passthrough: true };
  }
}

/**
 * Execute a pipeline of agents, chaining output from one to the next.
 * contentBlocks: optional Anthropic content array (for file attachments)
 * signal: optional AbortSignal
 */
export async function executePipeline(pipeline, userMessage, conversationHistory = [], callbacks = {}, contentBlocks = null, signal, model) {
  const { onAgentStart, onAgentComplete, onError } = callbacks;
  let currentInput = userMessage;
  let finalOutput = '';
  let hasRevised = false;
  let lastAgentMessages = null; // Store previous agent's messages for revision

  // Detect GitHub URLs and fetch repo context
  let githubContext = '';
  const githubRefs = detectGitHubRefs(userMessage);
  if (githubRefs.length > 0) {
    try {
      const contexts = await Promise.all(githubRefs.map(fetchRepoContext));
      githubContext = contexts.join('\n\n');
    } catch {
      // Continue without GitHub context if it fails
    }
  }

  // Gmail/Drive context
  let googleContext = '';
  if (detectEmailRequest(userMessage)) {
    try {
      const inbox = await fetchInbox(10);
      if (inbox) googleContext = inbox;
    } catch { /* continue without email context */ }
  }
  if (detectDriveRequest(userMessage)) {
    try {
      const files = await listDriveFiles();
      if (files) googleContext += (googleContext ? '\n\n' : '') + files;
    } catch { /* continue without drive context */ }
  }
  if (detectCalendarRequest(userMessage)) {
    try {
      const cal = await fetchCalendar(10);
      if (cal) googleContext += (googleContext ? '\n\n' : '') + cal;
    } catch { /* continue without calendar context */ }
  }

  // Web search for research-oriented agents (Scout, Lens)
  let searchContext = '';
  const researchAgents = ['scout', 'lens'];
  if (pipeline.some((id) => researchAgents.includes(id))) {
    try {
      const isBriefing = isBriefingRequest(userMessage);
      const queries = isBriefing ? generateBriefingQueries() : generateSearchQueries(userMessage);
      const count = isBriefing ? 8 : 5; // More results for briefings
      if (queries.length > 0) {
        const results = await Promise.all(queries.map((q) => webSearch(q, count)));
        searchContext = results.filter(Boolean).join('\n\n');
      }
    } catch {
      // Continue without search results
    }
  }

  for (let i = 0; i < pipeline.length; i++) {
    if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');

    const agentId = pipeline[i];
    const agent = AGENTS[agentId];
    if (!agent) continue;

    onAgentStart?.(agentId, i, pipeline.length);

    const isFirst = i === 0;
    const isChained = !isFirst;

    const messages = [];

    if (isFirst && conversationHistory.length > 0) {
      messages.push(...conversationHistory);
    }

    // Build the user message content
    if (isFirst && contentBlocks) {
      // First agent with file attachments — use content array
      let blocks = [...contentBlocks];

      // Append extra context to the text block
      const extraContext = [
        searchContext && `WEB SEARCH RESULTS (live, from Brave Search):\n${searchContext}`,
        githubContext && `GITHUB REPOSITORY CONTEXT (fetched automatically):\n${githubContext}`,
        googleContext && `GOOGLE WORKSPACE DATA:\n${googleContext}`,
      ].filter(Boolean).join('\n\n---\n');

      if (extraContext) {
        const textIdx = blocks.findIndex((b) => b.type === 'text');
        if (textIdx >= 0) {
          blocks[textIdx] = { type: 'text', text: `${blocks[textIdx].text}\n\n---\n${extraContext}` };
        }
      }

      messages.push({ role: 'user', content: blocks });
    } else {
      let prompt = currentInput;
      if (isChained) {
        prompt = `PREVIOUS AGENT OUTPUT:\n${currentInput}\n\nORIGINAL REQUEST:\n${userMessage}\n\nRefine, review, or build on the previous agent's output based on your role.`;
      }

      const extraContext = [
        isFirst && searchContext && `WEB SEARCH RESULTS (live, from Brave Search):\n${searchContext}`,
        isFirst && githubContext && `GITHUB REPOSITORY CONTEXT (fetched automatically):\n${githubContext}`,
        isFirst && googleContext && `GOOGLE WORKSPACE DATA:\n${googleContext}`,
      ].filter(Boolean).join('\n\n---\n');

      if (extraContext) {
        prompt = `${prompt}\n\n---\n${extraContext}`;
      }

      messages.push({ role: 'user', content: prompt });
    }

    try {
      const output = await callAPI(agent.systemPrompt, messages, 2048, signal, model);

      if (agentId === 'gate' && i > 0) {
        // Gate is an internal quality check — NEVER show Gate's review to the user
        const gateReview = output;
        const reportBeforeGate = finalOutput; // This is the actual report from the previous agent

        // Check if Gate wants a revision (handles **REVISE**, REVISE, etc.)
        const wantsRevise = /REVISE/i.test(gateReview) && !hasRevised;

        if (wantsRevise && lastAgentMessages) {
          hasRevised = true;
          const prevAgentId = pipeline[i - 1];
          const prevAgent = AGENTS[prevAgentId];
          if (prevAgent) {
            onAgentStart?.(prevAgentId, i, pipeline.length + 1);

            const revisedOutput = await callAPI(prevAgent.systemPrompt, [
              ...lastAgentMessages,
              { role: 'assistant', content: reportBeforeGate },
              { role: 'user', content: `Gate reviewed your output and said REVISE. Here is Gate's feedback:\n\n${gateReview}\n\nPlease fix ALL the issues Gate identified. Use the actual source URLs from the search results. Do not use placeholder "[link]" text. Output the corrected version only — no preamble.` },
            ], 2048, signal, model);

            finalOutput = revisedOutput;
            onAgentComplete?.(prevAgentId, revisedOutput, i, pipeline.length + 1);
          }
        }
        // Whether PASS or REVISE, finalOutput is the report (original or revised), never Gate's review
        break;
      }

      // Store this agent's messages for potential Gate revision
      lastAgentMessages = [...messages];
      finalOutput = output;
      currentInput = output;
      onAgentComplete?.(agentId, output, i, pipeline.length);
    } catch (err) {
      if (err.name === 'AbortError') throw err;
      onError?.(agentId, err);
      finalOutput = `Error from ${agent.name}: ${err.message}`;
      break;
    }
  }

  return finalOutput;
}
