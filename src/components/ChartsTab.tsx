import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { Campaign, ModeMeta, WeeklySpend } from '../types';
import { inr, inrCompact, metrics, num, pct } from '../analytics';

interface ChartsTabProps {
  campaigns: Campaign[];
  meta: ModeMeta;
}

const tooltipStyle = {
  backgroundColor: 'var(--card)',
  border: '1px solid var(--border)',
  borderRadius: 8,
  color: 'var(--text)',
  fontSize: 12,
};

export function ChartsTab({ campaigns, meta }: ChartsTabProps) {
  const funnelData = [
    { stage: 'Identified', value: campaigns.reduce((s, c) => s + c.identified, 0) },
    { stage: 'Sign-ups', value: meta.signups },
    { stage: 'Registrations', value: campaigns.reduce((s, c) => s + c.regs, 0) },
    { stage: 'Confirmed', value: meta.confirmed > 0 ? meta.confirmed : campaigns.reduce((s, c) => s + c.conf, 0) },
    { stage: 'Attendees', value: campaigns.reduce((s, c) => s + c.attendees, 0) },
  ];
  const funnelColors = ['#94A3B8', '#60A5FA', '#3B82F6', '#2563EB', '#1D4ED8'];

  const comboData = campaigns
    .filter((c) => c.id !== 'C08') // walk-in has zero spend, keep but handle gracefully
    .map((c) => {
      const m = metrics(c);
      return { name: c.id, attendees: c.attendees, cost: Math.round(m.costPerAttendee), fullName: c.name };
    });

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card title="Funnel & Pacing" subtitle="Identified to attendees across all channels">
          <div className="h-72 w-full">
            <ResponsiveContainer>
              <BarChart data={funnelData} layout="vertical" margin={{ left: 8, right: 24, top: 8, bottom: 8 }}>
                <CartesianGrid horizontal={false} stroke="var(--border)" />
                <XAxis type="number" tick={{ fill: 'var(--muted)', fontSize: 11 }} stroke="var(--border)" />
                <YAxis
                  type="category"
                  dataKey="stage"
                  tick={{ fill: 'var(--muted)', fontSize: 11 }}
                  stroke="var(--border)"
                  width={92}
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  cursor={{ fill: 'var(--border)', opacity: 0.3 }}
                  formatter={(v) => [num(Number(v)), 'Attendees']}
                />
                <Bar dataKey="value" radius={[0, 4, 4, 0]} barSize={26}>
                  {funnelData.map((d, i) => (
                    <Cell key={i} fill={funnelColors[i]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <FunnelRates data={funnelData} />
        </Card>

        <Card title="Channel Attendees vs Cost / Attendee" subtitle="Combo: attendees (bars) and cost per attendee (line)">
          <div className="h-72 w-full">
            <ResponsiveContainer>
              <ComposedChart data={comboData} margin={{ left: 8, right: 8, top: 8, bottom: 8 }}>
                <CartesianGrid stroke="var(--border)" vertical={false} />
                <XAxis dataKey="name" tick={{ fill: 'var(--muted)', fontSize: 11 }} stroke="var(--border)" />
                <YAxis
                  yAxisId="left"
                  tick={{ fill: 'var(--muted)', fontSize: 11 }}
                  stroke="var(--border)"
                  label={{ value: 'Attendees', angle: -90, position: 'insideLeft', fill: 'var(--muted)', fontSize: 11 }}
                />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  tick={{ fill: 'var(--muted)', fontSize: 11 }}
                  stroke="var(--border)"
                  tickFormatter={(v) => inrCompact(v)}
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(v, n) => (n === 'cost' ? [inr(Number(v)), 'Cost/Att'] : [num(Number(v)), 'Attendees'])}
                />
                <Legend wrapperStyle={{ fontSize: 11, color: 'var(--muted)' }} />
                <Bar yAxisId="left" dataKey="attendees" fill="#2563EB" radius={[4, 4, 0, 0]} barSize={26} name="Attendees" />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="cost"
                  stroke="#F59E0B"
                  strokeWidth={2}
                  dot={{ r: 3, fill: '#F59E0B' }}
                  name="Cost / Attendee"
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card title="Weekly Spend vs Reg Starts" subtitle="W03 to W15 (W15 includes net credit)" className="lg:col-span-2">
          <WeeklyChart weekly={meta.weekly} />
        </Card>

        <Card title="Day-1 vs Day-2 Retention" subtitle="Two-day gate show-up">
          <RetentionCard
            day1={campaigns.reduce((s, c) => s + c.day1, 0)}
            day2={campaigns.reduce((s, c) => s + c.day2, 0)}
            bothDays={meta.bothDays}
          />
        </Card>
      </div>
    </div>
  );
}

function WeeklyChart({ weekly }: { weekly: WeeklySpend[] }) {
  return (
    <div className="h-72 w-full">
      <ResponsiveContainer>
        <ComposedChart data={weekly} margin={{ left: 8, right: 8, top: 8, bottom: 8 }}>
          <CartesianGrid stroke="var(--border)" vertical={false} />
          <XAxis dataKey="week" tick={{ fill: 'var(--muted)', fontSize: 11 }} stroke="var(--border)" />
          <YAxis
            yAxisId="left"
            tick={{ fill: 'var(--muted)', fontSize: 11 }}
            stroke="var(--border)"
            tickFormatter={(v) => inrCompact(v)}
          />
          <YAxis
            yAxisId="right"
            orientation="right"
            tick={{ fill: 'var(--muted)', fontSize: 11 }}
            stroke="var(--border)"
          />
          <Tooltip
            contentStyle={tooltipStyle}
            formatter={(v, n) => (n === 'spend' ? [inr(Number(v)), 'Spend'] : [num(Number(v)), 'Reg starts'])}
          />
          <Legend wrapperStyle={{ fontSize: 11, color: 'var(--muted)' }} />
          <ReferenceLine y={0} yAxisId="left" stroke="var(--border)" />
          <Bar yAxisId="left" dataKey="spend" fill="#60A5FA" radius={[3, 3, 0, 0]} barSize={18} name="Spend" />
          <Line
            yAxisId="right"
            type="monotone"
            dataKey="regs"
            stroke="#2563EB"
            strokeWidth={2}
            dot={{ r: 3, fill: '#2563EB' }}
            name="Reg starts"
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

function FunnelRates({ data }: { data: { stage: string; value: number }[] }) {
  const rates: { from: string; to: string; rate: number }[] = [];
  for (let i = 0; i < data.length - 1; i++) {
    const a = data[i].value;
    const b = data[i + 1].value;
    const rate = a > 0 ? (b / a) * 100 : 0;
    rates.push({ from: data[i].stage, to: data[i + 1].stage, rate });
  }
  return (
    <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
      {rates.map((r) => (
        <div key={r.from + r.to} className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 py-2">
          <div className="text-[10px] uppercase tracking-wide text-[var(--muted)]">{r.from} → {r.to}</div>
          <div className="mt-0.5 text-sm font-semibold tnum text-[var(--text)]">{pct(r.rate)}</div>
        </div>
      ))}
    </div>
  );
}

function RetentionCard({ day1, day2, bothDays }: { day1: number; day2: number; bothDays: number }) {
  const d2OfD1 = day1 > 0 ? (day2 / day1) * 100 : 0;
  const bothOfTotal = day1 + day2 > 0 ? (bothDays / (day1 + day2 - bothDays)) * 100 : 0;
  return (
    <div className="flex h-full flex-col justify-between">
      <div className="space-y-3">
        <Row label="Day-1 show-ups" value={num(day1)} />
        <Row label="Day-2 show-ups" value={num(day2)} />
        <Row label="Both days (retained)" value={num(bothDays)} />
      </div>
      <div className="mt-4 space-y-2 border-t border-[var(--border)] pt-3">
        <MiniBar label="Day-2 / Day-1 retention" value={d2OfD1} />
        <MiniBar label="Loyal share of unique gates" value={Math.min(100, bothOfTotal)} />
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-xs text-[var(--muted)]">{label}</span>
      <span className="text-lg font-semibold tnum text-[var(--text)]">{value}</span>
    </div>
  );
}

function MiniBar({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <div className="flex items-center justify-between text-[11px]">
        <span className="text-[var(--muted)]">{label}</span>
        <span className="font-medium tnum text-[var(--text)]">{pct(value)}</span>
      </div>
      <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[var(--border)]">
        <div
          className="h-full rounded-full bg-[var(--accent)] transition-all"
          style={{ width: `${Math.max(2, Math.min(100, value))}%` }}
        />
      </div>
    </div>
  );
}

export function Card({
  title,
  subtitle,
  children,
  className = '',
  right,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  className?: string;
  right?: React.ReactNode;
}) {
  return (
    <section className={`rounded-xl border border-[var(--border)] bg-[var(--card)] p-4 shadow-card ${className}`}>
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-[var(--text)]">{title}</h3>
          {subtitle && <p className="mt-0.5 text-xs text-[var(--muted)]">{subtitle}</p>}
        </div>
        {right}
      </div>
      {children}
    </section>
  );
}
