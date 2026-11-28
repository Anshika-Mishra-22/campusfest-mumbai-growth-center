import { useMemo, useState } from 'react';
import { AlertTriangle, Gauge, TrendingDown, ArrowRight, Check } from 'lucide-react';
import type { Campaign } from '../types';
import { bottlenecks, inr, metrics, num, pct, projectShift } from '../analytics';
import { Card } from './ChartsTab';

interface DiagnosticsTabProps {
  campaigns: Campaign[];
  onApplyShift: (sourceId: string, targetId: string, amount: number, note: string) => void;
}

const verdictColor: Record<string, string> = {
  Scale: '#10B981',
  Adjust: '#F59E0B',
  Stop: '#EF4444',
};

export function DiagnosticsTab({ campaigns, onApplyShift }: DiagnosticsTabProps) {
  const rows = useMemo(() => campaigns.map(metrics).sort((a, b) => a.verdict.localeCompare(b.verdict)), [campaigns]);
  const bottle = useMemo(() => bottlenecks(campaigns), [campaigns]);

  const spendable = campaigns.filter((c) => c.spend > 0 && c.attendees > 0);
  const [sourceId, setSourceId] = useState(spendable[0]?.id ?? '');
  const [targetId, setTargetId] = useState(campaigns.find((c) => c.id !== sourceId)?.id ?? '');
  const [amount, setAmount] = useState(30000);

  const source = campaigns.find((c) => c.id === sourceId);
  const target = campaigns.find((c) => c.id === targetId);
  const projection = source && target ? projectShift(source, target, amount) : null;

  const maxAmount = source ? source.spend : 100000;

  function apply() {
    if (!source || !target || !projection) return;
    const note = `Shift ${inr(amount)} from ${source.name} to ${target.name}. Projected net attendee change: ${projection.gain >= 0 ? '+' : ''}${num(projection.gain)}.`;
    onApplyShift(source.id, target.id, amount, note);
  }

  return (
    <div className="space-y-4">
      <Card title="Auto-Classification" subtitle="Scale (Show ≥75% & Cost ≤₹110) · Adjust (60–74% or ₹111–150) · Stop (<60% or >₹150)">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[var(--border)] text-left text-[11px] uppercase tracking-wide text-[var(--muted)]">
                <th className="py-2 pr-3 font-medium">Campaign</th>
                <th className="py-2 px-3 font-medium">Owner</th>
                <th className="py-2 px-3 text-right font-medium">Show %</th>
                <th className="py-2 px-3 text-right font-medium">Cost/Att</th>
                <th className="py-2 px-3 text-right font-medium">Attendees</th>
                <th className="py-2 pl-3 font-medium">Verdict</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.c.id} className="border-b border-[var(--border)] last:border-0">
                  <td className="py-2.5 pr-3">
                    <div className="font-medium text-[var(--text)]">{r.c.name}</div>
                    <div className="text-[11px] text-[var(--muted)]">{r.c.id}</div>
                  </td>
                  <td className="py-2.5 px-3 text-[var(--muted)]">{r.c.owner}</td>
                  <td className="py-2.5 px-3 text-right tnum text-[var(--text)]">{pct(r.showRate)}</td>
                  <td className="py-2.5 px-3 text-right tnum text-[var(--text)]">
                    {r.c.attendees > 0 ? inr(r.costPerAttendee) : '-'}
                  </td>
                  <td className="py-2.5 px-3 text-right tnum text-[var(--text)]">{num(r.c.attendees)}</td>
                  <td className="py-2.5 pl-3">
                    <span
                      className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium"
                      style={{ background: `${verdictColor[r.verdict]}1A`, color: verdictColor[r.verdict] }}
                    >
                      <span className="h-1.5 w-1.5 rounded-full" style={{ background: verdictColor[r.verdict] }} />
                      {r.verdict}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {bottle.map((b) => {
          const Icon = b.label === 'Cost leak' ? TrendingDown : b.label === 'Show-up risk' ? AlertTriangle : Gauge;
          const color = b.severity === 'high' ? '#EF4444' : b.severity === 'med' ? '#F59E0B' : '#10B981';
          return (
            <Card key={b.label} title={b.label}>
              <div className="flex items-start gap-3">
                <div className="rounded-lg p-2" style={{ background: `${color}1A` }}>
                  <Icon size={18} style={{ color }} />
                </div>
                <div>
                  <div className="text-xl font-semibold tnum text-[var(--text)]">{b.value}</div>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--muted)]">{b.detail}</p>
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      <Card
        title="What-If Budget Shift"
        subtitle="Move spend from one campaign to another and preview the projected net attendee gain before applying."
      >
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <Field label="Source campaign (cut from)">
            <select
              value={sourceId}
              onChange={(e) => setSourceId(e.target.value)}
              className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)]"
            >
              {campaigns.filter((c) => c.spend > 0).map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </Field>
          <Field label="Target campaign (shift to)">
            <select
              value={targetId}
              onChange={(e) => setTargetId(e.target.value)}
              className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)]"
            >
              {campaigns.filter((c) => c.id !== sourceId).map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </Field>
          <Field label={`Amount: ${inr(amount)}`}>
            <input
              type="range"
              min={5000}
              max={Math.max(10000, maxAmount)}
              step={5000}
              value={amount}
              onChange={(e) => setAmount(Number(e.target.value))}
              className="w-full"
            />
            <div className="mt-1 flex justify-between text-[10px] text-[var(--muted)]">
              <span>{inr(5000)}</span>
              <span>{inr(maxAmount)}</span>
            </div>
          </Field>
        </div>

        {projection && source && target && (
          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
            <ProjCard
              label={`${source.name} after cut`}
              value={num(projection.newSourceAttendees)}
              delta={projection.newSourceAttendees - source.attendees}
            />
            <ProjCard
              label={`${target.name} after shift`}
              value={num(projection.newTargetAttendees)}
              delta={projection.newTargetAttendees - target.attendees}
            />
            <div className="rounded-lg border border-[var(--border)] bg-[var(--bg)] p-3">
              <div className="text-[11px] uppercase tracking-wide text-[var(--muted)]">Projected net attendee gain</div>
              <div
                className="mt-1 text-2xl font-semibold tnum"
                style={{ color: projection.gain >= 0 ? '#10B981' : '#EF4444' }}
              >
                {projection.gain >= 0 ? '+' : ''}{num(projection.gain)}
              </div>
              <button
                onClick={apply}
                className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[var(--accent)] px-3 py-2 text-sm font-medium text-white transition hover:opacity-90"
              >
                <Check size={15} />
                Apply Shift & Log Decision
              </button>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="mb-1.5 block text-[11px] font-medium uppercase tracking-wide text-[var(--muted)]">{label}</label>
      {children}
    </div>
  );
}

function ProjCard({ label, value, delta }: { label: string; value: string; delta: number }) {
  return (
    <div className="rounded-lg border border-[var(--border)] bg-[var(--bg)] p-3">
      <div className="text-[11px] uppercase tracking-wide text-[var(--muted)]">{label}</div>
      <div className="mt-1 flex items-baseline gap-2">
        <span className="text-2xl font-semibold tnum text-[var(--text)]">{value}</span>
        <span
          className="inline-flex items-center gap-0.5 text-xs font-medium"
          style={{ color: delta >= 0 ? '#10B981' : '#EF4444' }}
        >
          <ArrowRight size={12} className={delta < 0 ? 'rotate-45' : '-rotate-45'} />
          {delta >= 0 ? '+' : ''}{num(delta)}
        </span>
      </div>
    </div>
  );
}
