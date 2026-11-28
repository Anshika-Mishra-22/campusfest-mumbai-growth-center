import type { Campaign, ModeMeta } from './types';

export interface CampaignMetrics {
  c: Campaign;
  costPerAttendee: number;
  showRate: number; // attendees / regs * 100 (strategy deck definition)
  confRate: number; // conf / regs * 100
  regRate: number; // regs / identified * 100
  budgetUtil: number; // spend / budget * 100
  verdict: 'Scale' | 'Adjust' | 'Stop';
}

export function classify(c: Campaign): 'Scale' | 'Adjust' | 'Stop' {
  if (c.conf === 0) {
    // walk-in / direct: judge purely on cost efficiency (spend-driven)
    if (c.spend === 0) return 'Scale';
    return c.attendees > 0 && c.spend / c.attendees <= 110 ? 'Scale' : 'Adjust';
  }
  const show = c.regs > 0 ? (c.attendees / c.regs) * 100 : 0;
  const cost = c.attendees > 0 ? c.spend / c.attendees : Infinity;
  if (show >= 75 && cost <= 110) return 'Scale';
  if (show < 60 || cost > 150) return 'Stop';
  return 'Adjust';
}

export function metrics(c: Campaign): CampaignMetrics {
  const costPerAttendee = c.attendees > 0 ? c.spend / c.attendees : 0;
  const showRate = c.regs > 0 ? (c.attendees / c.regs) * 100 : 0;
  const confRate = c.regs > 0 ? (c.conf / c.regs) * 100 : 0;
  const regRate = c.identified > 0 ? (c.regs / c.identified) * 100 : 0;
  const budgetUtil = c.budget > 0 ? (c.spend / c.budget) * 100 : 0;
  const verdict = classify(c);
  return { c, costPerAttendee, showRate, confRate, regRate, budgetUtil, verdict };
}

export function totals(campaigns: Campaign[]) {
  const spend = campaigns.reduce((s, c) => s + c.spend, 0);
  const attendees = campaigns.reduce((s, c) => s + c.attendees, 0);
  const day1 = campaigns.reduce((s, c) => s + c.day1, 0);
  const day2 = campaigns.reduce((s, c) => s + c.day2, 0);
  const regs = campaigns.reduce((s, c) => s + c.regs, 0);
  const conf = campaigns.reduce((s, c) => s + c.conf, 0);
  const identified = campaigns.reduce((s, c) => s + c.identified, 0);
  const budget = campaigns.reduce((s, c) => s + c.budget, 0);
  const canc = campaigns.reduce((s, c) => s + c.canc, 0);
  const wait = campaigns.reduce((s, c) => s + c.wait, 0);
  const costPerAttendee = attendees > 0 ? spend / attendees : 0;
  const showRate = regs > 0 ? (attendees / regs) * 100 : 0;
  const capPct = (attendees / 8000) * 100;
  return { spend, attendees, day1, day2, regs, conf, identified, budget, canc, wait, costPerAttendee, showRate, capPct };
}

export function pct(n: number): string {
  return `${n.toFixed(1)}%`;
}

export function inr(n: number): string {
  const sign = n < 0 ? '-' : '';
  const v = Math.abs(Math.round(n));
  return `${sign}₹${v.toLocaleString('en-IN')}`;
}

export function inrCompact(n: number): string {
  const sign = n < 0 ? '-' : '';
  const v = Math.abs(n);
  if (v >= 100000) return `${sign}₹${(v / 100000).toFixed(2)}L`;
  if (v >= 1000) return `${sign}₹${(v / 1000).toFixed(1)}K`;
  return `${sign}₹${Math.round(v)}`;
}

export function num(n: number): string {
  return Math.round(n).toLocaleString('en-IN');
}

export function targetGapPct(attended: number, target: number): number {
  if (target === 0) return 0;
  return (attended / target) * 100;
}

export function projectShift(
  source: Campaign,
  target: Campaign,
  amount: number,
): { gain: number; newSourceAttendees: number; newTargetAttendees: number } {
  const sourceCpa = source.attendees > 0 ? source.spend / source.attendees : Infinity;
  const targetCpa = target.attendees > 0 ? target.spend / target.attendees : Infinity;
  const lostAttendees = isFinite(sourceCpa) ? amount / sourceCpa : 0;
  const gainedAttendees = isFinite(targetCpa) ? amount / targetCpa : 0;
  const gain = gainedAttendees - lostAttendees;
  return {
    gain,
    newSourceAttendees: Math.max(0, source.attendees - lostAttendees),
    newTargetAttendees: target.attendees + gainedAttendees,
  };
}

export function funnel(campaigns: Campaign[], meta: ModeMeta) {
  const identified = campaigns.reduce((s, c) => s + c.identified, 0);
  const regs = campaigns.reduce((s, c) => s + c.regs, 0);
  const conf = campaigns.reduce((s, c) => s + c.conf, 0);
  const attendees = campaigns.reduce((s, c) => s + c.attendees, 0);
  return [
    { stage: 'Identified', value: identified, fill: '#94A3B8' },
    { stage: 'Sign-ups', value: meta.signups > 0 ? meta.signups : regs, fill: '#60A5FA' },
    { stage: 'Registrations', value: regs, fill: '#3B82F6' },
    { stage: 'Confirmed', value: meta.confirmed > 0 ? meta.confirmed : conf, fill: '#2563EB' },
    { stage: 'Attendees', value: attendees, fill: '#1D4ED8' },
  ];
}

export function bottlenecks(campaigns: Campaign[]): { label: string; value: string; detail: string; severity: 'high' | 'med' | 'low' }[] {
  const m = campaigns.map(metrics);
  const spendChannels = m.filter((x) => x.c.spend > 0 && x.c.attendees > 0);
  const worstCpa = [...spendChannels].sort((a, b) => b.costPerAttendee - a.costPerAttendee)[0];
  const worstShow = [...spendChannels].sort((a, b) => a.showRate - b.showRate)[0];
  const mostCanc = [...m].sort((a, b) => b.c.canc - a.c.canc)[0];
  return [
    {
      label: 'Cost leak',
      value: worstCpa ? `${inr(worstCpa.costPerAttendee)}/att` : '-',
      detail: worstCpa ? `${worstCpa.c.name} is the most expensive channel per attendee.` : 'No spend channels.',
      severity: worstCpa && worstCpa.costPerAttendee > 150 ? 'high' : 'med',
    },
    {
      label: 'Show-up risk',
      value: worstShow ? pct(worstShow.showRate) : '-',
      detail: worstShow ? `${worstShow.c.name} has the lowest attendee-to-registration show rate.` : 'No confirmed base.',
      severity: worstShow && worstShow.showRate < 60 ? 'high' : 'med',
    },
    {
      label: 'Cancellation drag',
      value: mostCanc && mostCanc.c.canc > 0 ? num(mostCanc.c.canc) : '0',
      detail: mostCanc ? `${mostCanc.c.name} lost ${mostCanc.c.canc} confirmed attendees.` : 'No cancellations.',
      severity: mostCanc && mostCanc.c.canc >= 40 ? 'high' : 'med',
    },
  ];
}
