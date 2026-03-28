# ZamaiPort — Internal Agent Platform

Six AI agents, one orchestrator. Built for Zamai Solutions internal ops.

## Architecture

**Bridge** (orchestrator) reads your request, picks the right agent(s), and chains their outputs.

| Agent | Role | When it's called |
|-------|------|-----------------|
| **Scout** | Research & Analysis | Information gathering, briefings, market research |
| **Pen** | Brand Voice Writer | Proposals, emails, copy — all in Zamai voice |
| **Forge** | Code Gen & Review | Writing, debugging, reviewing code |
| **Helm** | Project Management | Task tracking, timelines, status updates |
| **Lens** | Fact Checker | Verify claims, cross-reference data |
| **Gate** | Quality Control | Final review — brand, tone, accuracy, formatting |

### Pipeline Examples

- Simple question → **Scout** (single agent)
- Draft a proposal → **Scout** → **Pen** → **Gate**
- Fact-check a report → **Lens** → **Gate**
- Code review → **Forge**

## Tech Stack

- React + Vite + Tailwind CSS v4
- Netlify Functions (Anthropic Claude API proxy)
- No backend — serverless only

## Setup

```bash
npm install
```

Create `.env` in the Netlify dashboard (or locally for `netlify dev`):

```
ANTHROPIC_API_KEY=sk-ant-...
```

## Development

```bash
netlify dev
```

Runs Vite dev server + Netlify Functions locally at `http://localhost:8888`.

## Deploy

Push to main. Netlify builds and deploys automatically.

## Project Structure

```
├── index.html
├── netlify.toml
├── netlify/functions/
│   └── chat.js              # Claude API proxy
├── src/
│   ├── agents/
│   │   ├── definitions.js   # Agent configs & system prompts
│   │   └── bridge.js        # Orchestrator (routing + chaining)
│   ├── components/
│   │   ├── Sidebar.jsx      # Agent roster
│   │   ├── ChatInput.jsx    # Message input
│   │   ├── MessageBubble.jsx # Chat messages
│   │   └── PipelineBadge.jsx # Active pipeline display
│   ├── hooks/
│   │   └── useChat.js       # Chat state management
│   ├── App.jsx
│   ├── main.jsx
│   └── index.css             # Tailwind + Zamai theme
```
