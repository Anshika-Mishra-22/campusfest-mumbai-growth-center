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
    const { message = '', history = [], mode = '2025', campaigns = [], tasks = [], decisionLog = [] } = body;

    // Exact live totals computed on the server so the LLM never mis-adds
    const totalSpend = campaigns.reduce((s: number, c: any) => s + (Number(c.spend) || 0), 0);
    const totalBudget = campaigns.reduce((s: number, c: any) => s + (Number(c.budget) || 0), 0);
    const totalRegs = campaigns.reduce((s: number, c: any) => s + (Number(c.registrations) || 0), 0);
    const totalConfirmed = campaigns.reduce((s: number, c: any) => s + (Number(c.confirmed) || 0), 0);
    const totalAttendees = campaigns.reduce((s: number, c: any) => s + (Number(c.attendees) || 0), 0);
    const blendedCAC = totalAttendees > 0 ? +(totalSpend / totalAttendees).toFixed(2) : 0;
    const overallShowUp = totalRegs > 0 ? +((totalAttendees / totalRegs) * 100).toFixed(1) : 0;
    const serverTotals = { totalSpend, totalBudget, totalRegs, totalConfirmed, totalAttendees, blendedCAC, overallShowUp };

    // Deterministic action builder so Confirm & Execute ALWAYS appears on pause/shift requests
    const buildProposalIfRequested = (q: string): any => {
      const lower = q.toLowerCase();
      const paidCamps = campaigns.filter((c: any) => Number(c.spend) > 0 && Number(c.attendees) > 0);
      const sorted = [...paidCamps].sort((a: any, b: any) => (a.spend / a.attendees) - (b.spend / b.attendees));
      const best = sorted[0];
      const worst = sorted[sorted.length - 1];

      if (lower.includes('shift') || lower.includes('move') || lower.includes('reallocate')) {
        const amtMatch = q.match(/(\d[\d,]*)/);
        const amount = amtMatch ? parseInt(amtMatch[1].replace(/,/g, ''), 10) : 30000;
        const mentioned = campaigns.filter((c: any) => lower.includes(String(c.name || '').toLowerCase()));
        const fromC = mentioned[0] || worst;
        const toC = mentioned.find((c: any) => c.id !== fromC?.id) || best;
        if (fromC && toC && fromC.id !== toC.id) {
          const fromCpa = fromC.attendees > 0 ? fromC.spend / fromC.attendees : 0;
          const toCpa = toC.attendees > 0 ? toC.spend / toC.attendees : 0;
          const net = Math.round((toCpa > 0 ? amount / toCpa : 0) - (fromCpa > 0 ? amount / fromCpa : 0));
          return {
            kind: 'shift',
            fromId: fromC.id,
            toId: toC.id,
            amount,
            summary: `Pause ${fromC.name} and shift ₹${amount.toLocaleString('en-IN')} to ${toC.name}`,
            rationale: `${fromC.name} costs ₹${fromCpa.toFixed(1)}/att vs ${toC.name} at ₹${toCpa.toFixed(1)}/att.`,
            expectedImpact: `Projected net change: ${net >= 0 ? '+' : ''}${net} attendees`
          };
        }
      } else if (lower.includes('pause')) {
        const target = campaigns.find((c: any) => lower.includes(String(c.name || '').toLowerCase())) || worst;
        if (target) {
          const cpa = target.attendees > 0 ? target.spend / target.attendees : 0;
          return {
            kind: 'pause',
            campaignId: target.id,
            summary: `Pause ${target.name}`,
            rationale: `High cost per attendee (₹${cpa.toFixed(1)}) on ${target.name}.`,
            expectedImpact: `Stops further spend on ${target.id}; existing ${target.attendees} attendees retained.`
          };
        }
      }
      return null;
    };

    const systemPrompt = `You are the Growth Analyst Copilot for CampusFest Mumbai (Challenge A: Attendee Growth, by Anshika Mishra).
STRICT RULES:
1. Always use the exact VERIFIED_TOTALS below as your starting baseline (never re-sum spend or attendees from scratch).
2. Show-Up % = (attendees / registrations) * 100. Cost/Attendee = spend / attendees.
3. Exclude Direct / Walk-In (spend === 0) when ranking best or worst campaign by cost.
4. Separate "Observed Data" from "Assumption". Only mention out-of-scope fields if the user actually asks about missing data (age, gender, GPA, ticket revenue, bank cash, ad creatives, or causal proof).
5. Keep replies concise (under 100 words), crisp bullets, no long dashes, and double-check every division.
6. When proposing a pause or budget shift, append one XML block at the very end:
<action>{"kind":"shift","fromId":"C02","toId":"C04","amount":30000,"summary":"Pause Paid Social and shift ₹30,000 to College Partnerships","rationale":"Paid Social costs ₹273.5/att vs College Partnerships at ₹80.5/att.","expectedImpact":"Net attendee change +263"}</action>

VERIFIED_TOTALS (Mode: ${mode}): ${JSON.stringify(serverTotals)}
CAMPAIGNS: ${JSON.stringify(campaigns)}
TASKS: ${JSON.stringify(tasks)}
DECISION_LOG: ${JSON.stringify(decisionLog)}
RECENT_CHAT: ${JSON.stringify(history.slice(-6))}`;

    const models = ['gemini-flash-lite-latest', 'gemini-flash-latest'];
    let lastErr = '';

    for (const model of models) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 7000);
      try {
        const r = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: controller.signal,
            body: JSON.stringify({
              contents: [{ parts: [{ text: `${systemPrompt}\n\nUser Question: ${message}` }] }]
            })
          }
        );
        clearTimeout(timer);
        if (!r.ok) {
          lastErr += `${model}: HTTP ${r.status} | `;
          continue;
        }
        const data: any = await r.json();
        let text: string = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
        let actionObj: any = null;
        const match = text.match(/<action>([\s\S]*?)<\/action>/);
        if (match) {
          try { actionObj = JSON.parse(match[1].trim()); } catch {}
          text = text.replace(/<action>[\s\S]*?<\/action>/, '').trim();
        }
        if (!actionObj) {
          actionObj = buildProposalIfRequested(message);
        }
        return res.status(200).json({
          reply: text,
          action: actionObj ? JSON.stringify(actionObj) : undefined,
          source: 'gemini',
          model: 'Live Data'
        });
      } catch (e: any) {
        clearTimeout(timer);
        lastErr += `${model}: ${e?.message || 'timeout'} | `;
      }
    }

    return res.status(500).json({ error: 'Gemini request failed', details: lastErr });
  } catch (err: any) {
    return res.status(500).json({ error: 'Copilot server error', details: String(err?.message || err) });
  }
}
