import { AGENTS, BRIDGE_SYSTEM_PROMPT } from './definitions';
import { detectGitHubRefs, fetchRepoContext } from './github';

const API_URL = '/.netlify/functions/chat';

async function callAPI(system, messages, maxTokens = 1024, signal) {
  const res = await fetch(API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ system, messages, max_tokens: maxTokens }),
    signal,
  });

  const text = await res.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error(
      res.ok
        ? 'Invalid response from server (not JSON)'
        : `Server returned ${res.status}: unable to reach API`
    );
  }

  if (!res.ok) {
    throw new Error(data.error || `API request failed (${res.status})`);
  }

  return data.content?.[0]?.text || '';
}

/**
 * Route a user message through Bridge to determine which agents to use.
 */
export async function routeMessage(userMessage, signal) {
  try {
    const text = await callAPI(BRIDGE_SYSTEM_PROMPT, [
      { role: 'user', content: userMessage },
    ], 256, signal);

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
export async function executePipeline(pipeline, userMessage, conversationHistory = [], callbacks = {}, contentBlocks = null, signal) {
  const { onAgentStart, onAgentComplete, onError } = callbacks;
  let currentInput = userMessage;
  let finalOutput = '';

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

      if (githubContext) {
        // Find the text block and append GitHub context
        const textIdx = blocks.findIndex((b) => b.type === 'text');
        if (textIdx >= 0) {
          blocks[textIdx] = {
            type: 'text',
            text: `${blocks[textIdx].text}\n\n---\nGITHUB REPOSITORY CONTEXT (fetched automatically):\n${githubContext}`,
          };
        }
      }

      messages.push({ role: 'user', content: blocks });
    } else {
      let prompt = currentInput;
      if (isChained) {
        prompt = `PREVIOUS AGENT OUTPUT:\n${currentInput}\n\nORIGINAL REQUEST:\n${userMessage}\n\nRefine, review, or build on the previous agent's output based on your role.`;
      }

      if (isFirst && githubContext) {
        prompt = `${prompt}\n\n---\nGITHUB REPOSITORY CONTEXT (fetched automatically):\n${githubContext}`;
      }

      messages.push({ role: 'user', content: prompt });
    }

    try {
      const output = await callAPI(agent.systemPrompt, messages, 2048, signal);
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
