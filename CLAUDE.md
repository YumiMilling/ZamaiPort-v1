# ZamaiPort — Claude Code Instructions

## Deploy Messages

Every commit message MUST include a clear, human-readable summary of what changed as the first line. This is critical because Netlify uses the commit message as the deploy message. Without it, deploys show "No deploy message" which makes it impossible to understand what was deployed.

Commit message format:
- First line: short summary of what was deployed (max 72 chars)
- Body: bullet points of specific changes if needed
- Keep it descriptive enough that someone reading the Netlify deploy log understands what changed

Examples:
- "Add light mode as default with dark/light toggle"
- "Fix Scout API error when server returns HTML instead of JSON"
- "Update agent system prompts for better routing accuracy"

## Project Overview

- **Stack**: React 19 + Vite 8 + TailwindCSS 4 + Netlify Functions
- **API**: Anthropic Claude API (proxied via `netlify/functions/chat.js`)
- **Hosting**: Netlify (auto-deploys from main branch)
- **Theme**: Light mode default, dark mode toggle (persisted in localStorage)
