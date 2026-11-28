import { useEffect, useMemo, useState } from 'react';
import { BarChart3, RotateCcw, ClipboardCheck, Sparkles } from 'lucide-react';
import { CAMPAIGNS_2025, CAMPAIGNS_2026, INITIAL_TASKS_2025, MODE_META } from './data';
import type { Campaign, CampaignStatus, DecisionLogEntry, Task } from './types';
import { usePersistedState, clearPersisted } from './usePersistedState';
import { totals, inr, num, pct } from './analytics';
import { ThemeToggle } from './components/ThemeToggle';
import { KpiCards } from './components/KpiCards';
import { ChartsTab } from './components/ChartsTab';
import { DiagnosticsTab } from './components/DiagnosticsTab';
import { ManageTab } from './components/ManageTab';
import { CopilotPanel, proposalToTask, describeProposalImpact } from './components/CopilotPanel';
import { Drawer, Modal } from './components/Modal';
import type { CopilotProposal } from './copilot';
import { metrics as metricsOf } from './analytics';
type Mode = '2025' | '2026';
type Tab = 'funnel' | 'diagnostics' | 'manage';

function App() {
  const [dark, setDark] = usePersistedState('theme', false);
  const [mode, setMode] = usePersistedState<Mode>('mode', '2025');
  const [campByMode, setCampByMode] = usePersistedState<Record<Mode, Campaign[]>>('campaigns', {
    '2025': CAMPAIGNS_2025,
    '2026': CAMPAIGNS_2026,
  });
  const [tasksByMode, setTasksByMode] = usePersistedState<Record<Mode, Task[]>>('tasks', {
    '2025': [...INITIAL_TASKS_2025],
    '2026': [],
  });
  const [decisions, setDecisions] = usePersistedState<DecisionLogEntry[]>('decisions', []);
  const [tab, setTab] = useState<Tab>('funnel');
  const [auditOpen, setAuditOpen] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
  }, [dark]);

  const campaigns = campByMode[mode];
  const meta = MODE_META[mode];
  const tasks = tasksByMode[mode];
  const t = useMemo(() => totals(campaigns), [campaigns]);

  function patchCampaign(id: string, patch: Partial<Campaign>) {
    setCampByMode((prev) => ({
      ...prev,
      [mode]: prev[mode].map((c) => (c.id === id ? { ...c, ...patch } : c)),
    }));
  }
  function addCampaign(c: Campaign) {
    setCampByMode((prev) => ({ ...prev, [mode]: [...prev[mode], c] }));
    logDecision('Add campaign', `Created ${c.name} (${c.id}) with budget ${inr(c.budget)}.`, 'New row added to dataset.');
  }
  function deleteCampaign(id: string) {
    setCampByMode((prev) => ({ ...prev, [mode]: prev[mode].filter((c) => c.id !== id) }));
    logDecision('Delete campaign', `Removed ${id} from dataset.`, 'Charts recomputed.');
  }
  function addTask(task: Task) {
    setTasksByMode((prev) => ({ ...prev, [mode]: [...prev[mode], task] }));
  }
  function updateTask(id: string, patch: Partial<Task>) {
    setTasksByMode((prev) => ({ ...prev, [mode]: prev[mode].map((tk) => (tk.id === id ? { ...tk, ...patch } : tk)) }));
  }
  function deleteTask(id: string) {
    setTasksByMode((prev) => ({ ...prev, [mode]: prev[mode].filter((tk) => tk.id !== id) }));
  }
  function logDecision(action: string, detail: string, impact: string) {
    setDecisions((prev) => [
      ...prev,
      { id: `d${Date.now()}`, ts: Date.now(), action, detail, author: 'Anshika Mishra', impact },
    ]);
  }

  function applyShift(sourceId: string, targetId: string, amount: number, note: string) {
    setCampByMode((prev) => ({
      ...prev,
      [mode]: prev[mode].map((c) => {
        if (c.id === sourceId) {
          const newSpend = Math.max(0, c.spend - amount);
          const cpa = c.attendees > 0 ? c.spend / c.attendees : 0;
          const lost = cpa > 0 ? amount / cpa : 0;
          const newAtt = Math.max(0, c.attendees - lost);
          const ratio = c.attendees > 0 ? newAtt / c.attendees : 1;
          return { ...c, spend: newSpend, budget: Math.max(0, c.budget - amount), attendees: Math.round(newAtt), day1: Math.round(c.day1 * ratio), day2: Math.round(c.day2 * ratio) };
        }
        if (c.id === targetId) {
          const newSpend = c.spend + amount;
          const cpa = c.attendees > 0 ? c.spend / c.attendees : 0;
          const gained = cpa > 0 ? amount / cpa : 0;
          const newAtt = c.attendees + gained;
          const ratio = c.attendees > 0 ? newAtt / c.attendees : 1;
          return { ...c, spend: newSpend, budget: c.budget + amount, attendees: Math.round(newAtt), day1: Math.round(c.day1 * ratio), day2: Math.round(c.day2 * ratio) };
        }
        return c;
      }),
    }));
    const src = campaigns.find((c) => c.id === sourceId);
    const tgt = campaigns.find((c) => c.id === targetId);
    logDecision('Budget shift', note, `Moved ${inr(amount)} from ${src?.name} to ${tgt?.name}.`);
    addTask({ id: `t${Date.now()}`, title: `Monitor ${tgt?.name} after ${inr(amount)} shift`, owner: tgt?.owner ?? 'Ops Desk', priority: 'High', status: 'To Do', createdAt: Date.now(), campaignId: targetId });
  }

  function confirmProposal(p: CopilotProposal) {
    if (p.kind === 'pause' && p.campaignId) {
      setCampByMode((prev) => ({
        ...prev,
        [mode]: prev[mode].map((c) => (c.id === p.campaignId ? { ...c, status: 'Paused' as CampaignStatus, budget: c.spend } : c)),
      }));
      const c = campaigns.find((x) => x.id === p.campaignId);
      logDecision('Pause campaign', `Paused ${c?.name} (${p.campaignId}). ${p.rationale}`, p.expectedImpact);
      addTask({ id: `t${Date.now()}`, title: `Confirm pause of ${c?.name}`, owner: c?.owner ?? 'Ops Desk', priority: 'High', status: 'To Do', createdAt: Date.now(), campaignId: p.campaignId });
    } else if (p.kind === 'shift' && p.fromId && p.toId && p.amount) {
      const src = campaigns.find((c) => c.id === p.fromId);
      const tgt = campaigns.find((c) => c.id === p.toId);
      applyShift(p.fromId, p.toId, p.amount, `Copilot: shift ${inr(p.amount)} from ${src?.name} to ${tgt?.name}.`);
      logDecision('Copilot shift', p.summary, describeProposalImpact(p, campaigns));
    }
  }

  function resetBaseline() {
    clearPersisted();
    setCampByMode({ '2025': CAMPAIGNS_2025, '2026': CAMPAIGNS_2026 });
    setTasksByMode({ '2025': [...INITIAL_TASKS_2025], '2026': [] });
    setDecisions([]);
    setMode('2025');
    setResetOpen(false);
  }

  const verdicts = campaigns.map(metricsOf);
  const scaleCount = verdicts.filter((v) => v.verdict === 'Scale').length;

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      {/* Top bar */}
      <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--header)] text-white">
        <div className="mx-auto flex max-w-[1600px] items-center gap-3 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div className="rounded-lg bg-[var(--accent)] p-1.5">
              <BarChart3 size={18} className="text-white" />
            </div>
            <div className="leading-tight">
              <h1 className="text-sm font-semibold sm:text-base">CampusFest Mumbai: Growth Center</h1>
              <p className="text-[11px] text-slate-400">Challenge A · Attendee Growth · Anshika Mishra (22B4242)</p>
            </div>
          </div>

          <div className="ml-auto flex items-center gap-2">
            <div className="hidden items-center rounded-lg border border-white/15 p-0.5 md:flex">
              {(['2025', '2026'] as Mode[]).map((m) => (
                <button
                  key={m}
                  onClick={() => setMode(m)}
                  className={`rounded-md px-3 py-1 text-xs font-medium transition ${
                    mode === m ? 'bg-[var(--accent)] text-white' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {MODE_META[m].label}
                </button>
              ))}
            </div>
            <button
              onClick={() => setAuditOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/10"
            >
              <ClipboardCheck size={14} />
              <span className="hidden sm:inline">Data Audit</span>
            </button>
            <button
              onClick={() => setResetOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/10"
            >
              <RotateCcw size={14} />
              <span className="hidden sm:inline">Reset</span>
            </button>
            <ThemeToggle dark={dark} onToggle={() => setDark(!dark)} />
          </div>
        </div>
        {/* mobile mode switcher */}
        <div className="flex items-center gap-1 border-t border-white/10 px-4 py-2 md:hidden">
          {(['2025', '2026'] as Mode[]).map((m) => (
            <button
              key={m}
              onClick={() => setMode(m)}
              className={`rounded-md px-3 py-1 text-xs font-medium ${mode === m ? 'bg-[var(--accent)] text-white' : 'text-slate-300'}`}
            >
              {MODE_META[m].label}
            </button>
          ))}
        </div>
      </header>

      <main className="mx-auto max-w-[1600px] px-4 py-5">
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
          {/* Left workspace */}
          <div className="xl:col-span-8">
            <div className="mb-4">
              <div className="mb-3 flex items-end justify-between">
                <div>
                  <h2 className="text-lg font-semibold text-[var(--text)]">{meta.label}</h2>
                  <p className="text-xs text-[var(--muted)]">
                    Target {num(meta.target)}{meta.stretchTarget ? ` / ${num(meta.stretchTarget)} stretch` : ''} attendees · {inr(meta.budget)} budget · {scaleCount} channels on Scale
                  </p>
                </div>
                <div className="text-right">
                  <div className="text-2xl font-semibold tnum text-[var(--text)]">{pct((t.attendees / meta.target) * 100)}</div>
                  <div className="text-[11px] text-[var(--muted)]">of target reached</div>
                </div>
              </div>
              <KpiCards
                attendees={t.attendees}
                target={meta.target}
                stretchTarget={meta.stretchTarget}
                showRate={t.showRate}
                spend={t.spend}
                costPerAttendee={t.costPerAttendee}
                venueCap={meta.venueCap}
              />
            </div>

            {/* Tabs */}
            <div className="mb-3 flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--card)] p-1">
              {([
                ['funnel', 'Funnel & Pacing'],
                ['diagnostics', 'Diagnostics & What-If'],
                ['manage', 'Campaigns, Tasks & Log'],
              ] as [Tab, string][]).map(([id, label]) => (
                <button
                  key={id}
                  onClick={() => setTab(id)}
                  className={`flex-1 rounded-md px-3 py-1.5 text-sm font-medium transition ${
                    tab === id ? 'bg-[var(--accent)] text-white' : 'text-[var(--muted)] hover:text-[var(--text)]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {tab === 'funnel' && <ChartsTab campaigns={campaigns} meta={meta} />}
            {tab === 'diagnostics' && <DiagnosticsTab campaigns={campaigns} onApplyShift={applyShift} />}
            {tab === 'manage' && (
              <ManageTab
                campaigns={campaigns}
                tasks={tasks}
                decisions={decisions}
                onEditCampaign={patchCampaign}
                onAddCampaign={addCampaign}
                onDeleteCampaign={deleteCampaign}
                onAddTask={addTask}
                onUpdateTask={updateTask}
                onDeleteTask={deleteTask}
              />
            )}
          </div>

          {/* Right copilot panel */}
          <aside className="xl:col-span-4">
            <div className="xl:sticky xl:top-[84px]">
              <CopilotPanel
                campaigns={campaigns}
                meta={meta}
                tasks={tasks}
                decisions={decisions}
                onConfirm={confirmProposal}
              />
            </div>
          </aside>
        </div>

        <footer className="mt-8 border-t border-[var(--border)] pt-4 text-center text-[11px] text-[var(--muted)]">
          CampusFest Mumbai: Growth Center · Built by Anshika Mishra (22B4242) · Challenge A: Attendee Growth · All figures computed live from the edited dataset.
        </footer>
      </main>

      <Drawer open={auditOpen} onClose={() => setAuditOpen(false)} title="Data Audit">
        <div className="space-y-4">
          <div className="rounded-lg border border-[var(--border)] bg-[var(--bg)] p-3">
            <div className="flex items-center gap-2">
              <Sparkles size={14} className="text-[var(--accent)]" />
              <h4 className="text-sm font-semibold text-[var(--text)]">Cleaning notes</h4>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-[var(--muted)]">
              The 2025 baseline was cleaned before analysis. The 2026 plan inherits the same hygiene rules.
            </p>
          </div>
          <AuditRow label="Duplicate retry rows removed" value={num(meta.audit.duplicatesRemoved)} detail="Sign-ups retried by the form were deduplicated by email + phone hash." />
          <AuditRow label="Internal / staff / test accounts excluded" value={num(meta.audit.internalAccountsExcluded)} detail="Staff, organiser, and QA test accounts were filtered out of verified attendees." />
          <AuditRow label="Direct walk-ins counted" value={num(meta.audit.directWalkIns)} detail="On-gate walk-ins with no upstream campaign were captured under Direct / Walk-In." />
          <AuditRow label="Week-15 net credit" value={inr(meta.audit.week15Credit)} detail="A vendor credit in Week 15 shows as negative spend in the weekly pacing chart." />
          <div className="rounded-lg border border-[var(--border)] bg-[var(--bg)] p-3 text-xs text-[var(--muted)]">
            Totals shown across the app: {num(t.attendees)} verified attendees, {inr(t.spend)} net spend, {inr(t.costPerAttendee)} per attendee.
          </div>
        </div>
      </Drawer>

      <Modal
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        title="Reset Baseline"
        subtitle="Restore the original cleaned 2025 and 2026 datasets and clear all edits, tasks and decisions."
      >
        <p className="text-sm text-[var(--muted)]">
          This clears your saved campaign edits, tasks, decision log and theme from this browser, and reloads the original baseline numbers.
        </p>
        <div className="mt-4 flex justify-end gap-2">
          <button onClick={() => setResetOpen(false)} className="rounded-lg border border-[var(--border)] px-3 py-1.5 text-sm text-[var(--muted)] hover:bg-[var(--bg)]">Cancel</button>
          <button onClick={resetBaseline} className="rounded-lg bg-red-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-red-700">Reset</button>
        </div>
      </Modal>
    </div>
  );
}

function AuditRow({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <div className="rounded-lg border border-[var(--border)] bg-[var(--card)] p-3">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-[var(--text)]">{label}</span>
        <span className="text-lg font-semibold tnum text-[var(--accent)]">{value}</span>
      </div>
      <p className="mt-1 text-[11px] text-[var(--muted)]">{detail}</p>
    </div>
  );
}

export default App;
