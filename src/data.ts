import type { Campaign, ModeMeta, WeeklySpend } from './types';

export const CAMPAIGNS_2025: Campaign[] = [
  { id: 'C01', name: 'Campus Ambassadors', owner: 'Meera Iyer', status: 'Active', budget: 52000, spend: 42000, identified: 600, regs: 520, conf: 480, canc: 23, wait: 13, attendees: 390, day1: 267, day2: 262 },
  { id: 'C02', name: 'Paid Social', owner: 'Arjun Verma', status: 'Watch / Cut', budget: 93000, spend: 93000, identified: 960, regs: 680, conf: 580, canc: 60, wait: 30, attendees: 340, day1: 240, day2: 214 },
  { id: 'C03', name: 'Creator Partners', owner: 'Nisha Rao', status: 'Watch / Cut', budget: 59000, spend: 59000, identified: 490, regs: 350, conf: 290, canc: 36, wait: 18, attendees: 175, day1: 129, day2: 111 },
  { id: 'C04', name: 'College Partnerships', owner: 'Meera Iyer', status: 'Active', budget: 41000, spend: 31000, identified: 500, regs: 450, conf: 420, canc: 18, wait: 9, attendees: 385, day1: 266, day2: 265 },
  { id: 'C05', name: 'Student Referrals', owner: 'Dev Malhotra', status: 'Active', budget: 19000, spend: 19000, identified: 410, regs: 350, conf: 320, canc: 18, wait: 9, attendees: 275, day1: 197, day2: 188 },
  { id: 'C06', name: 'Organic Search', owner: 'Arjun Verma', status: 'Active', budget: 14000, spend: 14000, identified: 290, regs: 250, conf: 225, canc: 17, wait: 6, attendees: 195, day1: 136, day2: 129 },
  { id: 'C07', name: 'Community Groups', owner: 'Nisha Rao', status: 'Active', budget: 16000, spend: 16000, identified: 250, regs: 200, conf: 185, canc: 11, wait: 3, attendees: 165, day1: 115, day2: 106 },
  { id: 'C08', name: 'Direct / Walk-In', owner: 'Ops Desk', status: 'Active', budget: 0, spend: 0, identified: 125, regs: 0, conf: 0, canc: 0, wait: 0, attendees: 125, day1: 80, day2: 70 },
];

// 2026 plan: identified/regs/conf/backfill derived to keep the schema consistent.
export const CAMPAIGNS_2026: Campaign[] = [
  { id: 'B01', name: 'College Society Co-Hosting', owner: 'Meera Iyer', status: 'Active', budget: 135000, spend: 135000, identified: 2200, regs: 2080, conf: 1940, canc: 90, wait: 60, attendees: 1750, day1: 1420, day2: 1240 },
  { id: 'B02', name: 'Group Squad Pass Referrals', owner: 'Dev Malhotra', status: 'Active', budget: 95000, spend: 95000, identified: 1750, regs: 1650, conf: 1520, canc: 70, wait: 40, attendees: 1350, day1: 1100, day2: 960 },
  { id: 'B03', name: 'WhatsApp Pass & Waitlist Engine', owner: 'Anshika Mishra', status: 'Active', budget: 55000, spend: 55000, identified: 1200, regs: 1120, conf: 1060, canc: 40, wait: 30, attendees: 950, day1: 810, day2: 720 },
  { id: 'B04', name: 'Pay-Per-Attendee Campus Reps', owner: 'Nisha Rao', status: 'Active', budget: 90000, spend: 90000, identified: 1150, regs: 1080, conf: 950, canc: 50, wait: 25, attendees: 750, day1: 600, day2: 510 },
  { id: 'B05', name: 'Retargeting Ads & Organic Search', owner: 'Arjun Verma', status: 'Watch / Cut', budget: 85000, spend: 85000, identified: 360, regs: 320, conf: 260, canc: 20, wait: 10, attendees: 200, day1: 155, day2: 120 },
];

const WEEKLY_2025: WeeklySpend[] = [
  { week: 'W03', spend: 12000, regs: 80 },
  { week: 'W04', spend: 18000, regs: 140 },
  { week: 'W05', spend: 22000, regs: 180 },
  { week: 'W06', spend: 26000, regs: 220 },
  { week: 'W07', spend: 28000, regs: 260 },
  { week: 'W08', spend: 30000, regs: 300 },
  { week: 'W09', spend: 28000, regs: 240 },
  { week: 'W10', spend: 26000, regs: 210 },
  { week: 'W11', spend: 22000, regs: 180 },
  { week: 'W12', spend: 18000, regs: 150 },
  { week: 'W13', spend: 14000, regs: 120 },
  { week: 'W14', spend: 10000, regs: 90 },
  { week: 'W15', spend: -2500, regs: 30 },
];

const WEEKLY_2026: WeeklySpend[] = [
  { week: 'W01', spend: 30000, regs: 200 },
  { week: 'W02', spend: 45000, regs: 320 },
  { week: 'W03', spend: 60000, regs: 480 },
  { week: 'W04', spend: 72000, regs: 620 },
  { week: 'W05', spend: 78000, regs: 720 },
  { week: 'W06', spend: 80000, regs: 760 },
  { week: 'W07', spend: 75000, regs: 700 },
  { week: 'W08', spend: 70000, regs: 640 },
  { week: 'W09', spend: 65000, regs: 580 },
  { week: 'W10', spend: 55000, regs: 480 },
  { week: 'W11', spend: 45000, regs: 380 },
  { week: 'W12', spend: 35000, regs: 300 },
  { week: 'W13', spend: 25000, regs: 220 },
  { week: 'W14', spend: 15000, regs: 160 },
  { week: 'W15', spend: -2500, regs: 80 },
];

export const MODE_META: Record<'2025' | '2026', ModeMeta> = {
  '2025': {
    id: '2025',
    label: '2025 Cleaned Data',
    target: 2200,
    budget: 300000,
    venueCap: 8000,
    audit: { duplicatesRemoved: 26, internalAccountsExcluded: 60, directWalkIns: 125, week15Credit: -2500 },
    weekly: WEEKLY_2025,
    day1Total: 1430,
    day2Total: 1345,
    bothDays: 725,
    signups: 2800,
    confirmed: 2500,
  },
  '2026': {
    id: '2026',
    label: '2026 Mumbai Plan',
    target: 5000,
    stretchTarget: 7000,
    budget: 460000,
    venueCap: 8000,
    audit: { duplicatesRemoved: 26, internalAccountsExcluded: 60, directWalkIns: 125, week15Credit: -2500 },
    weekly: WEEKLY_2026,
    day1Total: 4085,
    day2Total: 3550,
    bothDays: 2740,
    signups: 6250,
    confirmed: 5730,
  },
};

export const INITIAL_TASKS_2025 = [
  { id: 't1', title: 'Cut Paid Social weekly cap to ₹8,000', owner: 'Arjun Verma', priority: 'High', status: 'To Do', createdAt: Date.now() - 86400000, campaignId: 'C02' },
  { id: 't2', title: 'Onboard 4 new campus ambassadors', owner: 'Meera Iyer', priority: 'Medium', status: 'In Progress', createdAt: Date.now() - 2 * 86400000, campaignId: 'C01' },
  { id: 't3', title: 'Send waitlist SMS to 13 holdouts', owner: 'Meera Iyer', priority: 'Low', status: 'To Do', createdAt: Date.now() - 3 * 86400000, campaignId: 'C01' },
  { id: 't4', title: 'Reconcile Week-15 credit with finance', owner: 'Ops Desk', priority: 'Medium', status: 'Done', createdAt: Date.now() - 5 * 86400000 },
] as const;

export const OWNER_AVATARS: Record<string, string> = {
  'Meera Iyer': 'MI',
  'Arjun Verma': 'AV',
  'Nisha Rao': 'NR',
  'Dev Malhotra': 'DM',
  'Anshika Mishra': 'AM',
  'Ops Desk': 'OD',
};
