import { useState } from 'react';
import { Plus, Trash2, Check, ListChecks, ClipboardList } from 'lucide-react';
import type { Campaign, CampaignStatus, DecisionLogEntry, Task } from '../types';
import { inr, num, pct, metrics } from '../analytics';
import { Card } from './ChartsTab';

interface ManageTabProps {
  campaigns: Campaign[];
  tasks: Task[];
  decisions: DecisionLogEntry[];
  onEditCampaign: (id: string, patch: Partial<Campaign>) => void;
  onAddCampaign: (c: Campaign) => void;
  onDeleteCampaign: (id: string) => void;
  onAddTask: (t: Task) => void;
  onUpdateTask: (id: string, patch: Partial<Task>) => void;
  onDeleteTask: (id: string) => void;
}

const STATUSES: CampaignStatus[] = ['Active', 'Watch / Cut', 'Stop', 'Paused'];

export function ManageTab({
  campaigns,
  tasks,
  decisions,
  onEditCampaign,
  onAddCampaign,
  onDeleteCampaign,
  onAddTask,
  onUpdateTask,
  onDeleteTask,
}: ManageTabProps) {
  const [showAdd, setShowAdd] = useState(false);
  const [newName, setNewName] = useState('');
  const [newOwner, setNewOwner] = useState('');
  const [newBudget, setNewBudget] = useState(20000);

  function addCampaign() {
    if (!newName.trim()) return;
    const id = `N${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    onAddCampaign({
      id,
      name: newName.trim(),
      owner: newOwner.trim() || 'Unassigned',
      status: 'Active',
      budget: newBudget,
      spend: 0,
      identified: 0,
      regs: 0,
      conf: 0,
      canc: 0,
      wait: 0,
      attendees: 0,
      day1: 0,
      day2: 0,
    });
    setNewName('');
    setNewOwner('');
    setNewBudget(20000);
    setShowAdd(false);
  }

  return (
    <div className="space-y-4">
      <Card
        title="Campaigns"
        subtitle="Inline-edit status, budget, spend, registrations and attendees. All charts and KPIs recompute live."
        right={
          <button
            onClick={() => setShowAdd((s) => !s)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3 py-1.5 text-xs font-medium text-white transition hover:opacity-90"
          >
            <Plus size={14} /> Add Campaign
          </button>
        }
      >
        {showAdd && (
          <div className="mb-3 grid grid-cols-1 gap-2 rounded-lg border border-[var(--border)] bg-[var(--bg)] p-3 sm:grid-cols-4">
            <input
              placeholder="Campaign name"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="rounded-md border border-[var(--border)] bg-[var(--card)] px-2.5 py-1.5 text-sm text-[var(--text)]"
            />
            <input
              placeholder="Owner"
              value={newOwner}
              onChange={(e) => setNewOwner(e.target.value)}
              className="rounded-md border border-[var(--border)] bg-[var(--card)] px-2.5 py-1.5 text-sm text-[var(--text)]"
            />
            <input
              type="number"
              placeholder="Budget ₹"
              value={newBudget}
              onChange={(e) => setNewBudget(Number(e.target.value))}
              className="rounded-md border border-[var(--border)] bg-[var(--card)] px-2.5 py-1.5 text-sm text-[var(--text)] tnum"
            />
            <button
              onClick={addCampaign}
              className="inline-flex items-center justify-center gap-1.5 rounded-md bg-emerald-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-emerald-700"
            >
              <Check size={14} /> Create
            </button>
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[var(--border)] text-left text-[11px] uppercase tracking-wide text-[var(--muted)]">
                <th className="py-2 pr-3 font-medium">Campaign</th>
                <th className="py-2 px-2 font-medium">Status</th>
                <th className="py-2 px-2 text-right font-medium">Budget</th>
                <th className="py-2 px-2 text-right font-medium">Spend</th>
                <th className="py-2 px-2 text-right font-medium">Regs</th>
                <th className="py-2 px-2 text-right font-medium">Attendees</th>
                <th className="py-2 px-2 text-right font-medium">Show %</th>
                <th className="py-2 px-2 text-right font-medium">Cost/Att</th>
                <th className="py-2 pl-2"></th>
              </tr>
            </thead>
            <tbody>
              {campaigns.map((c) => {
                const m = metrics(c);
                return (
                  <tr key={c.id} className="border-b border-[var(--border)] last:border-0 hover:bg-[var(--bg)]">
                    <td className="py-2 pr-3">
                      <div className="font-medium text-[var(--text)]">{c.name}</div>
                      <div className="text-[11px] text-[var(--muted)]">{c.id} · {c.owner}</div>
                    </td>
                    <td className="py-2 px-2">
                      <select
                        value={c.status}
                        onChange={(e) => onEditCampaign(c.id, { status: e.target.value as CampaignStatus })}
                        className="rounded-md border border-[var(--border)] bg-[var(--card)] px-1.5 py-1 text-xs text-[var(--text)]"
                      >
                        {STATUSES.map((s) => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                    </td>
                    <td className="py-2 px-2 text-right">
                      <NumInput value={c.budget} onChange={(v) => onEditCampaign(c.id, { budget: v })} />
                    </td>
                    <td className="py-2 px-2 text-right">
                      <NumInput value={c.spend} onChange={(v) => onEditCampaign(c.id, { spend: v })} />
                    </td>
                    <td className="py-2 px-2 text-right">
                      <NumInput value={c.regs} onChange={(v) => onEditCampaign(c.id, { regs: v })} />
                    </td>
                    <td className="py-2 px-2 text-right">
                      <NumInput value={c.attendees} onChange={(v) => onEditCampaign(c.id, { attendees: v })} />
                    </td>
                    <td className="py-2 px-2 text-right tnum text-[var(--muted)]">{pct(m.showRate)}</td>
                    <td className="py-2 px-2 text-right tnum text-[var(--muted)]">
                      {c.attendees > 0 ? inr(m.costPerAttendee) : '-'}
                    </td>
                    <td className="py-2 pl-2 text-right">
                      <button
                        onClick={() => onDeleteCampaign(c.id)}
                        className="rounded-md p-1 text-[var(--muted)] hover:bg-red-500/10 hover:text-red-500"
                        aria-label="Delete campaign"
                      >
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <TaskBoard
          tasks={tasks}
          campaigns={campaigns}
          onAdd={onAddTask}
          onUpdate={onUpdateTask}
          onDelete={onDeleteTask}
        />
        <DecisionLog decisions={decisions} />
      </div>
    </div>
  );
}

function NumInput({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <input
      type="number"
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className="w-24 rounded-md border border-transparent bg-transparent px-1.5 py-1 text-right tnum text-[var(--text)] hover:border-[var(--border)] focus:border-[var(--accent)] focus:bg-[var(--card)] focus:outline-none"
    />
  );
}

function TaskBoard({
  tasks,
  campaigns,
  onAdd,
  onUpdate,
  onDelete,
}: {
  tasks: Task[];
  campaigns: Campaign[];
  onAdd: (t: Task) => void;
  onUpdate: (id: string, patch: Partial<Task>) => void;
  onDelete: (id: string) => void;
}) {
  const [title, setTitle] = useState('');
  const [owner, setOwner] = useState('');
  const [priority, setPriority] = useState<Task['priority']>('Medium');

  function add() {
    if (!title.trim()) return;
    onAdd({
      id: `t${Date.now()}`,
      title: title.trim(),
      owner: owner.trim() || 'Unassigned',
      priority,
      status: 'To Do',
      createdAt: Date.now(),
    });
    setTitle('');
    setOwner('');
  }

  const cols: Task['status'][] = ['To Do', 'In Progress', 'Done'];
  const prioColor: Record<string, string> = { High: '#EF4444', Medium: '#F59E0B', Low: '#10B981' };

  return (
    <Card title="Task Board" subtitle="CRUD tasks linked to campaigns and copilot actions" right={<ListChecks size={16} className="text-[var(--muted)]" />}>
      <div className="mb-3 flex flex-wrap gap-2">
        <input
          placeholder="Task title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="min-w-0 flex-1 rounded-md border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-sm text-[var(--text)]"
        />
        <input
          placeholder="Owner"
          value={owner}
          onChange={(e) => setOwner(e.target.value)}
          className="w-32 rounded-md border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-sm text-[var(--text)]"
        />
        <select
          value={priority}
          onChange={(e) => setPriority(e.target.value as Task['priority'])}
          className="rounded-md border border-[var(--border)] bg-[var(--bg)] px-2 py-1.5 text-sm text-[var(--text)]"
        >
          <option>Low</option>
          <option>Medium</option>
          <option>High</option>
        </select>
        <button
          onClick={add}
          className="inline-flex items-center gap-1 rounded-md bg-[var(--accent)] px-3 py-1.5 text-sm font-medium text-white hover:opacity-90"
        >
          <Plus size={14} /> Add
        </button>
      </div>

      <div className="grid grid-cols-3 gap-2">
        {cols.map((col) => (
          <div key={col} className="rounded-lg border border-[var(--border)] bg-[var(--bg)] p-2">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-[var(--muted)]">{col}</span>
              <span className="text-[10px] tnum text-[var(--muted)]">{tasks.filter((t) => t.status === col).length}</span>
            </div>
            <div className="space-y-2">
              {tasks.filter((t) => t.status === col).map((t) => {
                const linked = campaigns.find((c) => c.id === t.campaignId);
                return (
                  <div key={t.id} className="rounded-md border border-[var(--border)] bg-[var(--card)] p-2">
                    <div className="flex items-start justify-between gap-1">
                      <p className="text-xs font-medium text-[var(--text)]">{t.title}</p>
                      <button
                        onClick={() => onDelete(t.id)}
                        className="text-[var(--muted)] hover:text-red-500"
                        aria-label="Delete task"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                    <div className="mt-1.5 flex items-center gap-1.5 text-[10px] text-[var(--muted)]">
                      <span className="h-1.5 w-1.5 rounded-full" style={{ background: prioColor[t.priority] }} />
                      {t.owner}
                      {linked && <span>· {linked.id}</span>}
                    </div>
                    <div className="mt-1.5 flex gap-1">
                      {cols.map((s) => (
                        <button
                          key={s}
                          onClick={() => onUpdate(t.id, { status: s })}
                          className={`flex-1 rounded px-1 py-0.5 text-[10px] ${
                            t.status === s
                              ? 'bg-[var(--accent)] text-white'
                              : 'bg-[var(--border)] text-[var(--muted)]'
                          }`}
                        >
                          {s === 'To Do' ? 'Todo' : s === 'In Progress' ? 'Prog' : 'Done'}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
              {tasks.filter((t) => t.status === col).length === 0 && (
                <p className="py-3 text-center text-[10px] text-[var(--muted)]">No tasks</p>
              )}
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}

function DecisionLog({ decisions }: { decisions: DecisionLogEntry[] }) {
  return (
    <Card
      title="Decision Audit Log"
      subtitle="Timestamped record of copilot and manual actions"
      right={<ClipboardList size={16} className="text-[var(--muted)]" />}
    >
      <div className="max-h-80 overflow-y-auto">
        <table className="w-full text-xs">
          <thead className="sticky top-0 bg-[var(--card)]">
            <tr className="border-b border-[var(--border)] text-left text-[10px] uppercase tracking-wide text-[var(--muted)]">
              <th className="py-2 pr-2 font-medium">Time</th>
              <th className="py-2 px-2 font-medium">Action</th>
              <th className="py-2 px-2 font-medium">Impact</th>
            </tr>
          </thead>
          <tbody>
            {decisions.length === 0 && (
              <tr>
                <td colSpan={3} className="py-6 text-center text-[var(--muted)]">No decisions logged yet.</td>
              </tr>
            )}
            {[...decisions].reverse().map((d) => (
              <tr key={d.id} className="border-b border-[var(--border)] last:border-0">
                <td className="py-2 pr-2 align-top tnum text-[var(--muted)]">
                  {new Date(d.ts).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                </td>
                <td className="py-2 px-2 align-top">
                  <div className="font-medium text-[var(--text)]">{d.action}</div>
                  <div className="mt-0.5 text-[10px] text-[var(--muted)]">{d.detail}</div>
                </td>
                <td className="py-2 px-2 align-top text-[var(--muted)]">{d.impact}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
