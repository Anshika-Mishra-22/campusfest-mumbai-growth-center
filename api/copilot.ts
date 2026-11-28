// Vercel serverless function — zero external package imports.
// Standard (req, res) handler. Reads GEMINI_API_KEY from the server env and
// tries several Google Gemini model endpoints in order until one returns 200.

interface CopilotBody {
  mode: string;
  target?: number;
  stretchTarget?: number;
  budget?: number;
  venueCap?: number;
  campaigns: unknown;
  tasks: unknown;
  decisionLog: unknown;
  history: { role: string; text: string }[];
  message: string;
}

const SYSTEM_PROMPT = [
  'You are the Growth Analyst Copilot for CampusFest Mumbai (Challenge A: Attendee Growth).',
  'You receive live JSON with mode, campaigns, tasks, decisionLog, history and the user message.',
  'Grounding rules (strict):',
  '1. Compute every metric from the live JSON. Never invent figures.',
  '2. Show-Up % = (attendees / registrations) * 100.',
  '3. Cost per attendee = spend / attendees. Exclude Direct / Walk-In (spend === 0) when ranking best or worst channel.',
  '4. Label "Observed Data" (computed from JSON) separately from "Assumption".',
  '5. Refuse out-of-scope questions that need fields not present: attendee age, gender, GPA, ticket revenue, sponsor bank receipts, ad creatives, or causal proof. Say the field is not captured.',
  '6. Keep the answer under 110 words. Use Indian Rupee (Rs) figures. No long dashes.',
  '7. If you propose a campaign pause or budget shift, append a JSON block wrapped in <action>...</action> with keys: kind ("pause"|"shift"), campaignId or fromId+toId+amount, summary, rationale, expectedImpact. Otherwise omit the block.',
].join(' ');

const MODELS = ['gemini-2.5-flash', 'gemini-2.5-flash-lite', 'gemini-2.0-flash'];

function setCORS(res: any) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
}

function jsonFail(res: any, status: number, error: string, details?: string) {
  setCORS(res);
  res.setHeader('Content-Type', 'application/json');
  return res.status(status).json({ error, details: details || '' });
}

function extractText(data: any): string {
  const parts = data?.candidates?.[0]?.content?.parts;
  if (!Array.isArray(parts)) return '';
  return parts.map((p: { text?: string }) => (typeof p.text === 'string' ? p.text : '')).join('\n').trim();
}

function extractAction(text: string): string | undefined {
  const match = text.match(/<action>([\s\S]*?)<\/action>/);
  return match ? match[1].trim() : undefined;
}

export default async function handler(req: any, res: any) {
  if (req.method === 'OPTIONS') {
    setCORS(res);
    return res.status(204).end();
  }
  if (req.method !== 'POST') {
    return jsonFail(res, 405, 'Method not allowed. Use POST.');
  }

  const key = process.env.GEMINI_API_KEY;
  if (!key) {
    return jsonFail(res, 500, 'Gemini API key not configured on the server.', 'Set GEMINI_API_KEY in Vercel project environment variables.');
  }

  let body: CopilotBody;
  try {
    body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
  } catch {
    return jsonFail(res, 400, 'Invalid JSON body.');
  }

  const { mode, target, stretchTarget, budget, venueCap, campaigns, tasks, decisionLog, history, message } = body;

  const payload = {
    systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
    contents: [
      {
        role: 'user',
        parts: [
          {
            text: `Question: ${message}\n\nLive state JSON:\n${JSON.stringify({
              mode,
              target,
              stretchTarget,
              budget,
              venueCap,
              campaigns,
              tasks,
              decisionLog,
              history,
            })}`,
          },
        ],
      },
    ],
    generationConfig: { temperature: 0.2, maxOutputTokens: 600 },
  };

  const errors: string[] = [];

  for (const model of MODELS) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`;
    let upstream: Response;
    try {
      upstream = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
    } catch (err) {
      errors.push(`${model}: fetch failed (${(err as Error).message.slice(0, 80)})`);
      continue;
    }

    if (!upstream.ok) {
      const errText = await upstream.text().catch(() => '');
      errors.push(`${model}: HTTP ${upstream.status} ${errText.slice(0, 80)}`);
      continue;
    }

    const data = await upstream.json().catch(() => null);
    if (!data) {
      errors.push(`${model}: invalid JSON response`);
      continue;
    }

    const text = extractText(data);
    if (!text) {
      errors.push(`${model}: empty candidates`);
      continue;
    }

    setCORS(res);
    res.setHeader('Content-Type', 'application/json');
    return res.status(200).json({
      reply: text,
      action: extractAction(text),
      source: 'gemini',
      model,
    });
  }

  return jsonFail(res, 500, 'All Gemini model endpoints failed.', errors.join(' | '));
}
