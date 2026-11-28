export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed. Use POST.' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: 'GEMINI_API_KEY is not configured in Vercel.' });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    const { message, history = [], mode = '2025', campaigns = [], tasks = [], decisionLog = [] } = body;

    // 1. Dynamically discover live flash models available for this API key
    const listRes = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`);
    const listData: any = await listRes.json();
    const available: string[] = (listData.models || [])
      .filter((m: any) => Array.isArray(m.supportedGenerationMethods) && m.supportedGenerationMethods.includes('generateContent'))
      .map((m: any) => String(m.name || '').replace(/^models\//, ''))
      .filter((n: string) => n.includes('gemini') && !n.includes('embedding') && !n.includes('vision'));

    // Prefer newest flash models first
    const flashModels = available.filter(n => n.includes('flash')).sort().reverse();
    const candidates = [...new Set([...flashModels, ...available])].slice(0, 5);

    const systemPrompt = `You are the Growth Analyst Copilot for CampusFest Mumbai (Challenge A: Attendee Growth, by Anshika Mishra).
STRICT RULES:
1. Answer ONLY using the live JSON data below. Recalculate every total, Show-Up % (attendees / registrations * 100), and Cost/Attendee (spend / attendees) directly from the current JSON.
2. When ranking best/worst campaign by cost, exclude Direct / Walk-In (spend === 0).
3. Clearly separate "Observed Data" from "Assumption".
4. If asked about fields not in the data (attendee age, gender, GPA, ticket revenue, sponsor bank receipts, ad creatives, or causal proof), state plainly that the dataset cannot answer it and say what tracking is needed.
5. Keep replies concise (under 110 words), direct, in short bullets, with NO long dashes.
6. If proposing a campaign pause or budget shift, append one XML block at the very end:
<action>{"type":"reallocate","fromId":"C02","toId":"C04","amount":30000,"summary":"Pause Paid Social and shift ₹30,000 to College Partnerships"}</action>

LIVE STATE (Mode: ${mode}):
Campaigns: ${JSON.stringify(campaigns)}
Tasks: ${JSON.stringify(tasks)}
Decision Log: ${JSON.stringify(decisionLog)}
Recent Chat: ${JSON.stringify(history.slice(-6))}`;

    let lastErr = '';
    for (const model of candidates) {
      const r = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: `${systemPrompt}\n\nUser Question: ${message}` }] }]
          })
        }
      );
      if (!r.ok) {
        lastErr += `${model}: HTTP ${r.status} | `;
        continue;
      }
      const data: any = await r.json();
      let text: string = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      let action: any = null;
      const match = text.match(/<action>([\s\S]*?)<\/action>/);
      if (match) {
        try { action = JSON.parse(match[1].trim()); } catch {}
        text = text.replace(/<action>[\s\S]*?<\/action>/, '').trim();
      }
      return res.status(200).json({ reply: text, action, source: 'gemini', model });
    }

    return res.status(500).json({ error: 'No available Gemini model succeeded.', details: lastErr, candidates });
  } catch (err: any) {
    return res.status(500).json({ error: 'Copilot server error', details: String(err?.message || err) });
  }
}
