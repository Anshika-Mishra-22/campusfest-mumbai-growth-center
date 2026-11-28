# Project memory

## Product intent & audience

- Web app featuring a Copilot/assistant panel powered by Google Gemini LLM, with a local live-data analyst fallback when the API is unavailable.
- Deployed on Vercel (serverless functions for API routes).

## Brand personality & voice

- Copilot UI communicates provenance transparently: a subtle "Gemini Live" badge confirms when responses come from the live LLM vs. local fallback.
- Fallback is clean and unobtrusive — no error noise shown to end users.

## Visual design & UX direction

- Copilot assistant messages can show an emerald pill badge with a pulsing dot ("Gemini Live · <model>") when `source === "gemini"`.
- No badge appears for local fallback responses.
- Icons from lucide-react; Tailwind CSS for styling.

## Decisions, constraints & rationale

- `api/copilot.ts` uses zero external package imports — plain `export default async function handler(req, res)` signature for Vercel serverless compatibility.
- Gemini model fallback chain: `gemini-2.5-flash` → `gemini-2.5-flash-lite` → `gemini-2.0-flash`; first HTTP 200 wins.
- Response shape on success: `{ reply, action, source: "gemini", model }`; on failure: `{ error, details }` with status 500. Always JSON, never HTML.
- Action parsing (extracting `<action>` blocks) happens server-side; client receives pre-parsed `action` field.
- `vercel.json` rewrites `/api/(.*)` → `/api/$1` to prevent API routes from falling through to `index.html` (SPA fallback).
- `GEMINI_API_KEY` env var required in Vercel project settings for live Gemini.

## Open questions & assumptions

- Scope and capabilities of the local fallback "live-data analyst" are not fully specified.
- No rate-limiting, caching, or token-usage tracking on the Gemini proxy endpoint.
- Assumed Vercel serverless function timeout is sufficient for Gemini response latency.