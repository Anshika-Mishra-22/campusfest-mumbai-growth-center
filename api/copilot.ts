export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed. Use POST.' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: 'GEMINI_API_KEY is not configured in Vercel.' });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body ? req.body : {});
    const message = String(body.message ? body.message : '');
    const history = Array.isArray(body.history) ? body.history : [];
    const mode = String(body.mode ? body.mode : '2025');
    const campaigns = Array.isArray(body.campaigns) ? body.campaigns : [];
    const tasks = Array.isArray(body.tasks) ? body.tasks : [];
    const decisionLog = Array.isArray(body.decisionLog) ? body.decisionLog : [];

    // Pre-compute exact live totals and exact best/worst spend channels on server
    const totalSpend = campaigns.reduce((s: number, c: any) => s + (Number(c.spend) ? Number(c.spend) : 0), 0);
    const totalBudget = campaigns.reduce((s: number, c: any) => s + (Number(c.budget) ? Number(c.budget) : 0), 0);
    const totalRegs = campaigns.reduce((s: number, c: any) => s + (Number(c.registrations) ? Number(c.registrations) : 0), 0);
    const totalConfirmed = campaigns.reduce((s: number, c: any) => s + (Number(c.confirmed) ? Number(c.confirmed) : 0), 0);
    const totalAttendees = campaigns.reduce((s: number, c: any) => s + (Number(c.attendees) ? Number(c.attendees) : 0), 0);
    const blendedCAC = totalAttendees > 0 ? +(totalSpend / totalAttendees).toFixed(2) : 0;
    const overallShowUp = totalRegs > 0 ? +((totalAttendees / totalRegs) * 100).toFixed(1) : 0;

    const paidRanked = campaigns
      .filter((c: any) => Number(c.spend) > 0 && Number(c.attendees) > 0)
      .map((c: any) => ({
        id: c.id,
        name: c.name,
        spend: Number(c.spend),
        attendees: Number(c.attendees),
        costPerAttendee: +(Number(c.spend) / Number(c.attendees)).toFixed(2),
        showUpPct: Number(c.registrations) > 0 ? +((Number(c.attendees) / Number(c.registrations)) * 100).toFixed(1) : 0,
      }))
      .sort((a: any, b: any) => a.costPerAttendee - b.costPerAttendee);

    const bestSpendChannel = paidRanked[0] ? paidRanked[0] : null;
    const worstSpendChannel = paidRanked.length > 0 ? paidRanked[paidRanked.length - 1] : null;

    const serverTotals = {
      totalSpend,
      totalBudget,
      totalRegs,
      totalConfirmed,
      totalAttendees,
      blendedCAC,
      overallShowUp,
      bestSpendChannel,
      worstSpendChannel,
    };

    // Only attach a Confirm & Execute card when the user asks for an action or fix
    const wantsAction = /(pause|shift|move|reallocate|cut|recommend|propose|fix|what should|leak)/i.test(message);

    const buildProposal = (q: string): any => {
      if (!wantsAction) return null;
      const lower = q.toLowerCase();
      const best = bestSpendChannel;
      const worst = worstSpendChannel;

      if (lower.includes('shift') || lower.includes('move') || lower.includes('reallocate') || lower.includes('leak') || lower.includes('recommend')) {
        const amtMatch = q.match(/(\d[\d,]*)/);
        const amount = amtMatch ? parseInt(amtMatch[1].replace(/,/g, ''), 10) : 30000;
        const mentioned = campaigns.filter((c: any) => lower.includes(String(c.name ? c.name : '').toLowerCase()));
        const fromC = mentioned[0] ? mentioned[0] : worst;
        const toC = mentioned.find((c: any) => fromC && c.id !== fromC.id) ? mentioned.find((c: any) => fromC && c.id !== fromC.id) : best;
        if (fromC && toC && fromC.id !== toC.id) {
          const fromCpa = fromC.attendees > 0 ? fromC.spend / fromC.attendees : 0;
          const toCpa = toC.attendees > 0 ? toC.spend / toC.attendees : 0;
          const net = Math.round((toCpa > 0 ? amount / toCpa : 0) - (fromCpa > 0 ? amount / fromCpa : 0));
          const sign = net >= 0 ? '+' : '';
          return {
            kind: 'shift',
            fromId: fromC.id,
            toId: toC.id,
            amount,
            summary: 'Pause ' + fromC.name + ' and shift ₹' + amount.toLocaleString('en-IN') + ' to ' + toC.name,
            rationale: fromC.name + ' costs ₹' + fromCpa.toFixed(1) + '/att vs ' + toC.name + ' at ₹' + toCpa.toFixed(1) + '/att.',
            expectedImpact: 'Projected net change: ' + sign + net + ' attendees',
          };
        }
      } else if (lower.includes('pause')) {
        const target = campaigns.find((c: any) => lower.includes(String(c.name ? c.name : '').toLowerCase())) ? campaigns.find((c: any) => lower.includes(String(c.name ? c.name : '').toLowerCase())) : worst;
        if (target) {
          const cpa = target.attendees > 0 ? target.spend / target.attendees : 0;
          return {
            kind: 'pause',
            campaignId: target.id,
            summary: 'Pause ' + target.name,
            rationale: 'High cost per attendee (₹' + cpa.toFixed(1) + ') on ' + target.name + '.',
            expectedImpact: 'Stops further spend on ' + target.id + '; existing ' + target.attendees + ' attendees retained.',
          };
        }
      }
      return null;
    };

    const systemPrompt =
      'You are the Growth Analyst Copilot for CampusFest Mumbai (Challenge A: Attendee Growth, by Anshika Mishra).\n' +
      'STRICT RULES:\n' +
      '1. Always use the exact VERIFIED_TOTALS below (including bestSpendChannel and worstSpendChannel) as your ground truth. Never re-sum or re-rank from scratch.\n' +
      '2. Show-Up % = (attendees / registrations) * 100. Cost/Attendee = spend / attendees.\n' +
      '3. Separate "Observed Data" from "Assumption". Only mention out-of-scope fields (age, gender, GPA, ticket revenue, bank cash, ad creatives, causal proof) if the user actually asks about them.\n' +
      '4. Keep replies concise (under 100 words), crisp bullets, no long dashes, and double-check all arithmetic.\n' +
      '5. Do NOT output any XML or JSON tags in your text.\n\n' +
      'VERIFIED_TOTALS (Mode: ' + mode + '): ' + JSON.stringify(serverTotals) + '\n' +
      'CAMPAIGNS: ' + JSON.stringify(campaigns) + '\n' +
      'TASKS: ' + JSON.stringify(tasks) + '\n' +
      'DECISION_LOG: ' + JSON.stringify(decisionLog) + '\n' +
      'RECENT_CHAT: ' + JSON.stringify(history.slice(-6));

    const models = ['gemini-flash-lite-latest', 'gemini-flash-latest'];
    let lastErr = '';

    for (const model of models) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 7000);
      try {
        const url = 'https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent?key=' + encodeURIComponent(apiKey);
        const r = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            contents: [{ parts: [{ text: systemPrompt + '\n\nUser Question: ' + message }] }],
          }),
        });
        clearTimeout(timer);
        if (!r.ok) {
          lastErr += model + ': HTTP ' + r.status + ' ; ';
          continue;
        }
        const data: any = await r.json();
        const rawText = data && data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts && data.candidates[0].content.parts[0] ? String(data.candidates[0].content.parts[0].text) : '';
        const text = rawText.replace(/<action>[\s\S]*?<\/action>/g, '').trim();
        const actionObj = buildProposal(message);
        return res.status(200).json({
          reply: text,
          action: actionObj ? JSON.stringify(actionObj) : undefined,
          source: 'gemini',
          model: 'Live Data',
        });
      } catch (e: any) {
        clearTimeout(timer);
        lastErr += model + ': ' + String(e && e.message ? e.message : 'timeout') + ' ; ';
      }
    }

    return res.status(500).json({ error: 'Gemini request failed', details: lastErr });
  } catch (err: any) {
    return res.status(500).json({ error: 'Copilot server error', details: String(err && err.message ? err.message : err) });
  }
}
