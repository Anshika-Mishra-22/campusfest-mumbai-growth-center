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

    // Pre-compute exact live totals on the server so the LLM never mis-adds
    const totalSpend = campaigns.reduce((s: number, c: any) => s + (Number(c.spend) || 0), 0);
    const totalBudget = campaigns.reduce((s: number, c: any) => s + (Number(c.budget) || 0), 0);
    const totalRegs = campaigns.reduce((s: number, c: any) => s + (Number(c.registrations) || 0), 0);
    const totalConfirmed = campaigns.reduce((s: number, c: any) => s + (Number(c.confirmed) || 0), 0);
    const totalAttendees = campaigns.reduce((s: number, c: any) => s + (Number(c.attendees) || 0), 0);
    const blendedCAC = totalAttendees > 0 ? +(totalSpend / totalAttendees).toFixed(2) : 0;
    const overallShowUp = totalRegs > 0 ? +((totalAttendees / totalRegs) * 100).toFixed(1) : 0;
    const serverTotals = { totalSpend, totalBudget, totalRegs, totalConfirmed, totalAttendees, blendedCAC, overallShowUp };

    // Discover live models and prefer full flash over flash-lite
    const listRes = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`);
    const listData: any = await listRes.json();
    const available: string[] = (listData.models || [])
      .filter((m: any) => Array.isArray(m.supportedGenerationMethods) && m.supportedGenerationMethods.includes('generateContent'))
      .map((m: any) => String(m.name || '').replace(/^models\//, ''))
      .filter((n: string) => n.includes('gemini') && !n.includes('embedding') && !n.includes('vision'));

    const fullFlash = available.filter(n => n.includes('flash') && !n.includes('lite')).sort().reverse();
    const liteFlash = available.filter(n => n.includes('flash') && n.includes('lite')).sort().reverse();
    const candidates = [...new Set([...fullFlash, ...liteFlash, ...available])].slice(0, 5);

    const systemPrompt = `You are the Growth Analyst Copilot for CampusFest Mumbai (Challenge A: Attendee Growth, by Anshika Mishra).
STRICT RULES:
1. Always use the exact VERIFIED_TOTALS below as your starting baseline (never re-sum spend or attendees in your head).
2. Show-Up % = (attendees / registrations) * 100. Cost/Attendee = spend / attendees.
3. Exclude Direct / Walk-In (spend === 0) when ranking best or worst campaign by cost.
4. Clearly separate "Observed Data" from "Assumption". Only mention out-of-scope fields if the user actually asks about missing data (like age, gender, GPA, ticket revenue, bank cash, ad creatives, or causal proof).
5. Keep replies concise (under 100 words), crisp bullets, no long dashes, and double-check all arithmetic.
6. If proposing a campaign pause or budget shift, append one XML block at the very end:
<action>{"type":"reallocate","fromId":"C02","toId":"C04","amount":30000,"summary":"Pause Paid Social and shift ₹30,000 to College Partnerships"}</action>

VERIFIED_TOTALS (Mode: ${mode}): ${JSON.stringify(serverTotals)}
CAMPAIGNS: ${JSON.stringify(campaigns)}
TASKS: ${JSON.stringify(tasks)}
DECISION_LOG: ${JSON.stringify(decisionLog)}
RECENT_CHAT: ${JSON.stringify(history.slice(-6))}`;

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
      return res.status(200).json({ reply: text, action, source: 'gemini', model: 'Live Data' });
    }

    return res.status(500).json({ error: 'No available Gemini model succeeded.', details: lastErr, candidates });
  } catch (err: any) {
    return res.status(500).json({ error: 'Copilot server error', details: String(err?.message || err) });
  }
}
