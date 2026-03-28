# ZamaiPort — CATSP Information Portal

A public information portal for Zambia's **Comprehensive Agriculture Transformation Support Program (CATSP)**, built by [ZAMAI Solutions](https://zamaisolutions.com).

CATSP is Zambia's 10-year, K113.8 billion ($5.7B) Second National Agriculture Investment Plan (2024–2033), covering 7 sub-programs and 26 investment areas.

## Pages

| Page | Description |
|------|-------------|
| `index.html` | Landing page with budget visualizations and audience cards |
| `about.html` | CATSP vision, strategic framework, governance, and target outcomes |
| `programs.html` | All 7 sub-programs with investment areas and policy instruments |
| `contact.html` | Resources, downloads, and key institution contacts |

## Features

- **AI Chatbot** — Claude-powered CATSP Navigator with role-based responses (farmer, investor, NGO, government, citizen)
- **Interactive Visualizations** — money scale, donut chart, budget bars, timeline
- **Responsive Design** — mobile-first with scroll animations
- **Multilingual** — supports English, Bemba, and Nyanja responses via chatbot

## Tech Stack

- HTML5 / CSS3 / Vanilla JavaScript
- Netlify (hosting + serverless functions)
- Anthropic Claude API (chatbot)
- Google Fonts (Plus Jakarta Sans, Cormorant Garamond, DM Sans)

## Local Development

1. Install the [Netlify CLI](https://docs.netlify.com/cli/get-started/):
   ```bash
   npm install -g netlify-cli
   ```

2. Set up environment variables:
   ```bash
   cp .env.example .env
   # Add your ANTHROPIC_API_KEY
   ```

3. Start the dev server:
   ```bash
   netlify dev
   ```

   The site will be available at `http://localhost:8888`.

## Environment Variables

| Variable | Description |
|----------|-------------|
| `ANTHROPIC_API_KEY` | API key for the CATSP Navigator chatbot |

## Project Structure

```
├── index.html              # Home page
├── about.html              # About CATSP
├── programs.html           # 7 Sub-programs detail
├── contact.html            # Resources & contacts
├── netlify.toml            # Netlify build config
├── netlify/functions/
│   └── chat.js             # Claude API serverless function
├── src/
│   ├── assets/             # Images and logos
│   ├── css/styles.css      # All styles
│   └── js/
│       ├── main.js         # UI interactions & animations
│       └── chatbot.js      # CATSP Navigator chatbot
└── brand/                  # Brand guide & assets
```

## Deployment

The site deploys automatically to Netlify on push. Configure the `ANTHROPIC_API_KEY` environment variable in the Netlify dashboard under **Site settings > Environment variables**.
