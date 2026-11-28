export type CampaignStatus = 'Active' | 'Watch / Cut' | 'Stop' | 'Paused';

export interface Campaign {
  id: string;
  name: string;
  owner: string;
  status: CampaignStatus;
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

export interface Task {
  id: string;
  title: string;
  owner: string;
  priority: 'Low' | 'Medium' | 'High';
  status: 'To Do' | 'In Progress' | 'Done';
  createdAt: number;
  campaignId?: string;
}

export interface DecisionLogEntry {
  id: string;
  ts: number;
  action: string;
  detail: string;
  author: string;
  impact: string;
}

export interface WeeklySpend {
  week: string;
  spend: number;
  regs: number;
}

export interface DataAuditNotes {
  duplicatesRemoved: number;
  internalAccountsExcluded: number;
  directWalkIns: number;
  week15Credit: number;
}

export interface ModeMeta {
  id: '2025' | '2026';
  label: string;
  target: number;
  stretchTarget?: number;
  budget: number;
  venueCap: number;
  audit: DataAuditNotes;
  weekly: WeeklySpend[];
  day1Total: number;
  day2Total: number;
  bothDays: number;
  signups: number;
  confirmed: number;
}
