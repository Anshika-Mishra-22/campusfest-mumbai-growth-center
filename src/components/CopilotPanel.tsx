import { useRef, useState } from 'react';
import { Bot, Send, Check, X, AlertCircle, Loader2 } from 'lucide-react';
import type { Campaign, DecisionLogEntry, ModeMeta, Task } from '../types';
import { analyze, callServer, type CopilotContext, type CopilotProposal, type CopilotResponse } from '../copilot';
import { inr, num } from '../analytics';

interface CopilotPanelProps {
  campaigns: Campaign[];
  meta: ModeMeta;
  tasks: Task[];
  decisions: DecisionLogEntry[];
  onConfirm: (p: CopilotProposal) => void;
}

const QUICK_CHIPS = [
  'Find spend leak',
  'Best vs worst channel',
  'Pause Paid Social & shift ₹30,000 to College Partnerships',
  'What is the average age of attendees and bank cash received?',
];

interface Message {
  role: 'user' | 'assistant';
  text: string;
  observed?: string[];
  assumptions?: string[];
  proposal?: CopilotProposal;
  refused?: boolean;
  source: 'local' | 'server';
  model?: string;
}

export function CopilotPanel({ campaigns, meta, tasks, decisions, onConfirm }: CopilotPanelProps) {
  const [messages, setMessages] = useState<Message[]>([
    {
      role: 'assistant',
      source: 'local',
      text: `I am the Growth Analyst Copilot. I compute every number from the live campaign state. Ask me about spend leaks, channel efficiency, or propose a pause / budget shift. Out-of-scope questions (attendee age, gender, GPA, ticket revenue, sponsor bank receipts, ad creatives, causal proof) will be refused.`,
    },
  ]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<CopilotProposal | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const ctx: CopilotContext = { campaigns, meta, tasks, decisions };

  async function send(q: string) {
    const query = q.trim();
    if (!query || busy) return;
    setInput('');
    setBusy(true);
    const userMsg: Message = { role: 'user', text: query, source: 'local' };
    setMessages((m) => [...m, userMsg]);

    const history = messages.map((m) => ({ role: m.role, text: m.text }));

    let resp: CopilotResponse;
    let source: 'local' | 'server' = 'local';
    let model: string | undefined;
    try {
      const reply = await callServer(query, ctx, history);
      resp = {
        text: reply.text,
        observed: [],
        assumptions: [],
        proposal: reply.action,
      };
      source = 'server';
      model = reply.model;
    } catch {
      resp = analyze(query, ctx);
      source = 'local';
    }

    const replyMsg: Message = {
      role: 'assistant',
      text: resp.text,
      observed: resp.observed,
      assumptions: resp.assumptions,
      proposal: resp.proposal,
      refused: resp.refused,
      source,
      model,
    };
    setMessages((m) => [...m, replyMsg]);
    if (resp.proposal) setPending(resp.proposal);
    setBusy(false);
    setTimeout(() => {
      scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
    }, 50);
  }

  function confirmProposal() {
    if (!pending) return;
    onConfirm(pending);
    setMessages((m) => [
      ...m,
      {
        role: 'assistant',
        text: `Executed: ${pending.summary}. Campaigns, tasks and the Decision Audit Log have been updated; all charts refreshed.`,
        source: 'local',
      },
    ]);
    setPending(null);
  }

  function dismissProposal() {
    setPending(null);
  }

  return (
    <div className="flex h-full flex-col rounded-xl border border-[var(--border)] bg-[var(--card)] shadow-card">
      <div className="flex items-center justify-between border-b border-[var(--border)] px-4 py-3">
        <div className="flex items-center gap-2">
          <div className="rounded-lg bg-[var(--accent)]/10 p-1.5">
            <Bot size={16} className="text-[var(--accent)]" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-[var(--text)]">Growth Analyst Copilot</h3>
            <p className="text-[11px] text-[var(--muted)]">Live Grounded Analyst</p>
          </div>
        </div>
      </div>

      <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-3" style={{ maxHeight: 'calc(100vh - 280px)' }}>
        {messages.map((m, i) => (
          <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div
              className={`max-w-[88%] rounded-xl px-3 py-2 text-sm ${
                m.role === 'user'
                  ? 'bg-[var(--accent)] text-white'
                  : m.refused
                  ? 'border border-amber-400/40 bg-amber-400/10 text-[var(--text)]'
                  : 'border border-[var(--border)] bg-[var(--bg)] text-[var(--text)]'
              }`}
            >
              <p className="whitespace-pre-wrap leading-relaxed">{m.text}</p>
              {m.observed && m.observed.length > 0 && (
                <div className="mt-2 border-t border-[var(--border)] pt-1.5 text-[11px]">
                  <div className="font-semibold text-[var(--muted)]">Observed Data</div>
                  <ul className="mt-0.5 list-disc pl-4 text-[var(--muted)]">
                    {m.observed.map((o, j) => <li key={j}>{o}</li>)}
                  </ul>
                </div>
              )}
              {m.assumptions && m.assumptions.length > 0 && (
                <div className="mt-1.5 text-[11px]">
                  <div className="font-semibold text-[var(--muted)]">Assumption</div>
                  <ul className="mt-0.5 list-disc pl-4 text-[var(--muted)]">
                    {m.assumptions.map((a, j) => <li key={j}>{a}</li>)}
                  </ul>
                </div>
              )}
              {m.source === 'server' && (
                <div className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-600 dark:text-emerald-400">
                  <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse-subtle" />
                  CampusFest AI{m.model ? ` · ${m.model}` : ''}
                </div>
              )}
            </div>
          </div>
        ))}

        {pending && (
          <div className="rounded-xl border-2 border-[var(--accent)]/40 bg-[var(--accent)]/5 p-3 animate-fade-in">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--accent)]">
              <AlertCircle size={13} /> Proposed action
            </div>
            <p className="mt-1 text-sm font-medium text-[var(--text)]">{pending.summary}</p>
            <p className="mt-0.5 text-xs text-[var(--muted)]">{pending.rationale}</p>
            <p className="mt-0.5 text-xs text-[var(--muted)]">Impact: {pending.expectedImpact}</p>
            <div className="mt-2 flex gap-2">
              <button
                onClick={confirmProposal}
                className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-emerald-700"
              >
                <Check size={12} /> Confirm & Execute
              </button>
              <button
                onClick={dismissProposal}
                className="inline-flex items-center gap-1 rounded-md border border-[var(--border)] px-2.5 py-1 text-xs font-medium text-[var(--muted)] hover:bg-[var(--bg)]"
              >
                <X size={12} /> Dismiss
              </button>
            </div>
          </div>
        )}

        {busy && (
          <div className="flex justify-start">
            <div className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs text-[var(--muted)]">
              <Loader2 size={12} className="animate-spin" /> Analysing live state…
            </div>
          </div>
        )}
      </div>

      <div className="border-t border-[var(--border)] px-4 py-3">
        <div className="mb-2 flex flex-wrap gap-1.5">
          {QUICK_CHIPS.map((chip) => (
            <button
              key={chip}
              onClick={() => send(chip)}
              className="rounded-full border border-[var(--border)] px-2.5 py-1 text-[11px] text-[var(--muted)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
            >
              {chip}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && send(input)}
            placeholder="Ask about spend, channels, or propose a shift…"
            className="min-w-0 flex-1 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)] placeholder:text-[var(--muted)] focus:border-[var(--accent)] focus:outline-none"
          />
          <button
            onClick={() => send(input)}
            disabled={busy}
            className="inline-flex items-center justify-center rounded-lg bg-[var(--accent)] p-2 text-white transition hover:opacity-90 disabled:opacity-50"
            aria-label="Send"
          >
            <Send size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}

export function proposalToTask(p: CopilotProposal): { title: string; campaignId?: string } {
  if (p.kind === 'pause') return { title: `Execute pause: ${p.summary}`, campaignId: p.campaignId };
  return { title: `Execute budget shift: ${p.summary}`, campaignId: p.toId };
}

export function describeProposalImpact(p: CopilotProposal, campaigns: Campaign[]): string {
  if (p.kind === 'pause') {
    const c = campaigns.find((x) => x.id === p.campaignId);
    return c ? `${num(c.attendees)} attendees retained, future conversions stopped` : p.expectedImpact;
  }
  if (p.kind === 'shift' && p.fromId && p.toId && p.amount) {
    const s = campaigns.find((x) => x.id === p.fromId);
    const t = campaigns.find((x) => x.id === p.toId);
    if (!s || !t) return p.expectedImpact;
    const sCpa = s.attendees > 0 ? s.spend / s.attendees : 0;
    const tCpa = t.attendees > 0 ? t.spend / t.attendees : 0;
    const lost = sCpa > 0 ? p.amount / sCpa : 0;
    const gained = tCpa > 0 ? p.amount / tCpa : 0;
    return `Net attendee change approx ${num(gained - lost)} (${inr(p.amount)} moved)`;
  }
  return p.expectedImpact;
}
