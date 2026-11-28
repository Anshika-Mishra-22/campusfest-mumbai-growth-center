import type { Campaign, ModeMeta, Task, DecisionLogEntry } from './types';
import { metrics, inr, num, pct, totals } from './analytics';

export interface CopilotContext {
  campaigns: Campaign[];
  meta: ModeMeta;
  tasks: Task[];
  decisions: DecisionLogEntry[];
}

export interface CopilotProposal {
  kind: 'pause' | 'shift';
  campaignId?: string;
  fromId?: string;
  toId?: string;
  amount?: number;
  summary: string;
  rationale: string;
  expectedImpact: string;
}

export interface CopilotResponse {
  text: string;
  observed: string[];
  assumptions: string[];
  proposal?: CopilotProposal;
  refused?: boolean;
}

const OUT_OF_SCOPE = [
  'age', 'gender', 'gpa', 'ticket revenue', 'bank', 'cash', 'sponsor', 'ad creative', 'causal',
];

function isOutOfScope(q: string): string | null {
  const lower = q.toLowerCase();
  for (const term of OUT_OF_SCOPE) {
    if (lower.includes(term)) {
      if (lower.includes('age') || lower.includes('gender') || lower.includes('gpa')) {
        return 'Attendee demographics like age, gender, and GPA are not captured in the registration dataset, so I cannot answer that. I can only reason about funnel volume, spend, show-up rate, and channel efficiency.';
      }
      if (lower.includes('revenue') || lower.includes('bank') || lower.includes('cash') || lower.includes('sponsor')) {
        return 'Ticket revenue, sponsor bank receipts, and cash flow are outside this growth dataset. I only track marketing spend, registrations, confirmations, and gate attendance.';
      }
      if (lower.includes('creative')) {
        return 'Ad creative performance is not in scope. I can compare channel-level cost per attendee and show-up rate, but not creative variants.';
      }
      if (lower.includes('causal')) {
        return 'I cannot prove causal attribution from this dataset. I can report observed correlations between spend and attendance per channel, but not counterfactual causation.';
      }
    }
  }
  return null;
}

export function analyze(q: string, ctx: CopilotContext): CopilotResponse {
  const refused = isOutOfScope(q);
  if (refused) {
    return {
      text: refused,
      observed: [],
      assumptions: ['Refusal is data-scope based, not a system error.'],
      refused: true,
    };
  }

  const t = totals(ctx.campaigns);
  const m = ctx.campaigns.map(metrics);
  const lower = q.toLowerCase();

  if (lower.includes('best') && lower.includes('worst')) {
    const ranked = [...m]
      .filter((x) => x.c.spend > 0 && x.c.attendees > 0)
      .sort((a, b) => a.costPerAttendee - b.costPerAttendee);
    const best = ranked[0];
    const worst = ranked[ranked.length - 1];
    const bestCost = inr(best.costPerAttendee);
    const bestShow = pct(best.showRate);
    const bestAtt = num(best.c.attendees);
    const worstCost = inr(worst.costPerAttendee);
    const worstShow = pct(worst.showRate);
    return {
      text: 'Best channel by cost efficiency is ' + best.c.name + ' at ' + bestCost + '/attendee (' + bestShow + ' show rate, ' + bestAtt + ' attendees). Worst is ' + worst.c.name + ' at ' + worstCost + '/attendee (' + worstShow + ' show rate). Reallocating from worst to best would lift net attendees.',
      observed: [
        best.c.name + ': ' + bestCost + '/att, ' + bestShow + ' show',
        worst.c.name + ': ' + worstCost + '/att, ' + worstShow + ' show',
      ],
      assumptions: ['Ranking excludes Direct / Walk-In (zero spend) and uses observed cost per attendee; no causal claim.'],
    };
  }

  if (lower.includes('spend leak') || lower.includes('leak')) {
    const over = m.filter((x) => x.c.budget > 0 && x.c.spend > x.c.budget);
    const expensive = [...m]
      .filter((x) => x.c.spend > 0 && x.c.attendees > 0)
      .sort((a, b) => b.costPerAttendee - a.costPerAttendee)[0];
    const watchCut = ctx.campaigns.filter((c) => c.status === 'Watch / Cut');
    const overIds = over.length > 0 ? over.map((x) => x.c.id).join(', ') : 'none';
    const watchIds = watchCut.length > 0 ? watchCut.map((c) => c.id).join(', ') : 'none';
    const budgetNote = expensive.c.spend > expensive.c.budget
      ? 'over budget by ' + inr(expensive.c.spend - expensive.c.budget)
      : 'fully spent at ' + inr(expensive.c.spend);
    return {
      text: 'Largest spend leak: ' + expensive.c.name + ' costs ' + inr(expensive.costPerAttendee) + '/attendee, ' + budgetNote + '. ' + watchCut.length + ' campaigns are flagged Watch/Cut.',
      observed: [
        expensive.c.name + ': ' + inr(expensive.costPerAttendee) + '/att',
        'Over-budget campaigns: ' + overIds,
        'Watch/Cut: ' + watchIds,
      ],
      assumptions: ['Leak defined as high cost per attendee plus full/over budget utilisation.'],
    };
  }

  if (lower.includes('paid social') && lower.includes('college partnership')) {
    const paid = ctx.campaigns.find((c) => c.name.toLowerCase().includes('paid social'));
    const college = ctx.campaigns.find((c) => c.name.toLowerCase().includes('college partnership'));
    if (!paid || !college) {
      return { text: 'I could not find both Paid Social and College Partnerships in the current dataset.', observed: [], assumptions: [] };
    }
    const amount = 30000;
    const sourceCpa = paid.attendees > 0 ? paid.spend / paid.attendees : 0;
    const targetCpa = college.attendees > 0 ? college.spend / college.attendees : 0;
    const lost = sourceCpa > 0 ? amount / sourceCpa : 0;
    const gained = targetCpa > 0 ? amount / targetCpa : 0;
    const net = gained - lost;
    const sign = net >= 0 ? '+' : '';
    return {
      text: 'Proposing to pause Paid Social and shift ' + inr(amount) + ' to College Partnerships. Paid Social would lose ~' + num(lost) + ' attendees while College Partnerships would gain ~' + num(gained) + ', for a net change of ' + sign + num(net) + ' attendees.',
      observed: [
        'Paid Social: ' + inr(sourceCpa) + '/att, ' + num(paid.attendees) + ' attendees',
        'College Partnerships: ' + inr(targetCpa) + '/att, ' + num(college.attendees) + ' attendees',
      ],
      assumptions: [
        'Future cost per attendee stays at the observed level.',
        'Paused campaign keeps its confirmed attendees but stops new conversions.',
      ],
      proposal: {
        kind: 'shift',
        fromId: paid.id,
        toId: college.id,
        amount,
        summary: 'Pause Paid Social and shift ' + inr(amount) + ' to College Partnerships',
        rationale: 'Paid Social costs ' + inr(sourceCpa) + '/att vs College Partnerships at ' + inr(targetCpa) + '/att.',
        expectedImpact: 'Net attendee change: ' + sign + num(net),
      },
    };
  }

  if (lower.includes('pause')) {
    const target = ctx.campaigns.find((c) => lower.includes(c.name.toLowerCase()));
    if (target) {
      const tm = metrics(target);
      return {
        text: 'Proposing to pause ' + target.name + '. It currently delivers ' + num(target.attendees) + ' attendees at ' + inr(tm.costPerAttendee) + '/attendee with a ' + pct(tm.showRate) + ' show rate.',
        observed: [
          target.name + ': ' + num(target.attendees) + ' attendees',
          'Cost/att: ' + inr(tm.costPerAttendee),
          'Show rate: ' + pct(tm.showRate),
        ],
        assumptions: ['Pausing stops new conversions but retains already-confirmed attendees.'],
        proposal: {
          kind: 'pause',
          campaignId: target.id,
          summary: 'Pause ' + target.name,
          rationale: 'Cost/att ' + inr(tm.costPerAttendee) + ' and show ' + pct(tm.showRate) + '.',
          expectedImpact: 'Stops future conversions from ' + target.id + '; ' + num(target.attendees) + ' existing attendees retained.',
        },
      };
    }
  }

  const scale = m.filter((x) => x.verdict === 'Scale');
  const stop = m.filter((x) => x.verdict === 'Stop');
  const adjust = m.filter((x) => x.verdict === 'Adjust');
  const topChannel = [...m].sort((a, b) => b.c.attendees - a.c.attendees)[0];
  const bestSpend = [...m]
    .filter((x) => x.c.spend > 0 && x.c.attendees > 0)
    .sort((a, b) => a.costPerAttendee - b.costPerAttendee)[0];

  return {
    text: 'Across ' + ctx.campaigns.length + ' campaigns you have ' + num(t.attendees) + ' verified attendees against a ' + num(ctx.meta.target) + ' target (' + pct((t.attendees / ctx.meta.target) * 100) + '). Net spend is ' + inr(t.spend) + ' at ' + inr(t.costPerAttendee) + '/attendee. ' + scale.length + ' Scale, ' + adjust.length + ' Adjust, ' + stop.length + ' Stop. Best spend channel is ' + bestSpend.c.name + ' at ' + inr(bestSpend.costPerAttendee) + '/attendee.',
    observed: [
      'Verified attendees: ' + num(t.attendees) + ' / ' + num(ctx.meta.target),
      'Net spend: ' + inr(t.spend),
      'Cost/attendee: ' + inr(t.costPerAttendee),
      'Top volume: ' + topChannel.c.name + ' (' + num(topChannel.c.attendees) + ')',
      'Best spend channel: ' + bestSpend.c.name + ' at ' + inr(bestSpend.costPerAttendee) + '/att',
    ],
    assumptions: ['Classification uses show >=75% & cost <=Rs 110 for Scale; <60% or >Rs 150 for Stop. Best-channel ranking excludes Direct / Walk-In.'],
  };
}

export interface ServerReply {
  text: string;
  action?: CopilotProposal;
  model?: string;
}

function tryParseAction(raw: string | undefined): CopilotProposal | undefined {
  if (!raw) return undefined;
  try {
    return JSON.parse(raw) as CopilotProposal;
  } catch {
    return undefined;
  }
}

export async function callServer(
  q: string,
  ctx: CopilotContext,
  history: { role: string; text: string }[]
): Promise<ServerReply> {
  const payload = {
    mode: ctx.meta.id,
    target: ctx.meta.target,
    stretchTarget: ctx.meta.stretchTarget,
    budget: ctx.meta.budget,
    venueCap: ctx.meta.venueCap,
    campaigns: ctx.campaigns,
    tasks: ctx.tasks,
    decisionLog: ctx.decisions,
    history,
    message: q,
  };
  let res: Response;
  try {
    res = await fetch('/api/copilot', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  } catch {
    throw new Error('Server unreachable');
  }
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error('Server error ' + res.status + ': ' + errText.slice(0, 120));
  }
  const data = (await res.json()) as {
    reply?: string;
    action?: string;
    source?: string;
    model?: string;
    error?: string;
  };
  if (!data.reply) {
    throw new Error(data.error ? data.error : 'Empty server response');
  }
  return {
    text: data.reply.replace(/<action>[\s\S]*?<\/action>/g, '').trim(),
    action: tryParseAction(data.action),
    model: data.model,
  };
}

export function parseAction(text: string): CopilotProposal | undefined {
  const match = text.match(/<action>([\s\S]*?)<\/action>/);
  if (!match) return undefined;
  try {
    return JSON.parse(match[1].trim()) as CopilotProposal;
  } catch {
    return undefined;
  }
}
