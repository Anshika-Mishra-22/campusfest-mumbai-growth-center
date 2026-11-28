import type { VercelRequest, VercelResponse } from '@vercel/node';

interface Campaign {
  id: string;
  name: string;
  owner: string;
  status: string;
  budget: number;
  spend: number;
  identified: number;
  regs: number;
  conf: number;
  canc: number;
  wait: number;
  attendees: number;
  day1: number;
  day2: number;
}

interface CopilotBody {
  mode: string;
  target?: number;
  stretchTarget?: number;
  budget?: number;
  venueCap?: number;
  campaigns: Campaign[];
  tasks: unknown[];
  decisionLog: unknown[];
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

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method === 'OPTIONS') {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    return res.status(204).end();
  }
  if (req.method !== 'POST') {
    res.setHeader('Access-Control-Allow-Origin', '*');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const key = process.env.GEMINI_API_KEY;
  if (!key) {
    res.setHeader('Access-Control-Allow-Origin', '*');
    return res.status(503).json({ error: 'Gemini API key not configured on the server.' });
  }

  let body: CopilotBody;
  try {
    body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
  } catch {
    res.setHeader('Access-Control-Allow-Origin', '*');
    return res.status(400).json({ error: 'Invalid JSON body.' });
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

  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(key)}`;
    const upstream = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!upstream.ok) {
      const errText = await upstream.text();
      res.setHeader('Access-Control-Allow-Origin', '*');
      return res.status(502).json({ error: `Gemini upstream error ${upstream.status}: ${errText.slice(0, 160)}` });
    }
    const data = await upstream.json();
    const text: string =
      data?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text).join('\n') ?? '';
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Content-Type', 'application/json');
    return res.status(200).json({ text: text || 'No response from Gemini.' });
  } catch (err) {
    res.setHeader('Access-Control-Allow-Origin', '*');
    return res.status(502).json({ error: `Gemini call failed: ${(err as Error).message.slice(0, 160)}` });
  }
}
