import { TrendingUp, Users, Wallet, Building2, ArrowDownRight, ArrowUpRight } from 'lucide-react';
import { inr, num, pct } from '../analytics';

interface KpiCardsProps {
  attendees: number;
  target: number;
  stretchTarget?: number;
  showRate: number;
  spend: number;
  costPerAttendee: number;
  venueCap: number;
}

export function KpiCards({
  attendees,
  target,
  stretchTarget,
  showRate,
  spend,
  costPerAttendee,
  venueCap,
}: KpiCardsProps) {
  const targetPct = (attendees / target) * 100;
  const capPct = (attendees / venueCap) * 100;
  const onTrack = attendees >= target;

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <KpiCard
        icon={<Users size={16} />}
        label="Verified Attendees"
        value={num(attendees)}
        sub={`of ${num(target)} target${stretchTarget ? ` · ${num(stretchTarget)} stretch` : ''}`}
        progress={Math.min(100, targetPct)}
        progressLabel={`${pct(targetPct)} of target`}
        tone={onTrack ? 'good' : 'warn'}
      />
      <KpiCard
        icon={<TrendingUp size={16} />}
        label="Gate Show-Up %"
        value={pct(showRate)}
        sub="attendees / registrations"
        progress={Math.min(100, showRate)}
        progressLabel={showRate >= 75 ? 'Healthy' : showRate >= 60 ? 'Watch' : 'Risk'}
        tone={showRate >= 75 ? 'good' : showRate >= 60 ? 'warn' : 'bad'}
      />
      <KpiCard
        icon={<Wallet size={16} />}
        label="Net Spend"
        value={inr(spend)}
        sub={`${inr(costPerAttendee)} per attendee`}
        progress={Math.min(100, (spend / 460000) * 100)}
        progressLabel="share of plan"
        tone="neutral"
      />
      <KpiCard
        icon={<Building2 size={16} />}
        label="Venue Capacity"
        value={pct(capPct)}
        sub={`${num(attendees)} of ${num(venueCap)} 2-day cap`}
        progress={Math.min(100, capPct)}
        progressLabel={capPct < 60 ? 'Headroom available' : 'Near capacity'}
        tone={capPct < 80 ? 'good' : 'bad'}
      />
    </div>
  );
}

interface KpiCardProps {
  icon: React.ReactNode;
  label: string;
  value: string;
  sub: string;
  progress: number;
  progressLabel: string;
  tone: 'good' | 'warn' | 'bad' | 'neutral';
}

function KpiCard({ icon, label, value, sub, progress, progressLabel, tone }: KpiCardProps) {
  const barColor =
    tone === 'good' ? '#10B981' : tone === 'warn' ? '#F59E0B' : tone === 'bad' ? '#EF4444' : 'var(--accent)';
  return (
    <div className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-4 shadow-card transition hover:shadow-pop">
      <div className="flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-[var(--muted)]">
          {icon}
          {label}
        </span>
        {tone === 'good' && <ArrowUpRight size={14} className="text-emerald-500" />}
        {tone === 'bad' && <ArrowDownRight size={14} className="text-red-500" />}
      </div>
      <div className="mt-2 text-2xl font-semibold tnum text-[var(--text)]">{value}</div>
      <div className="mt-0.5 text-xs text-[var(--muted)]">{sub}</div>
      <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[var(--border)]">
        <div
          className="h-full rounded-full transition-all duration-500"
          style={{ width: `${Math.max(2, Math.min(100, progress))}%`, background: barColor }}
        />
      </div>
      <div className="mt-1.5 text-[11px] text-[var(--muted)]">{progressLabel}</div>
    </div>
  );
}
