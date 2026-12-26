import { Clock } from 'lucide-react';
import { ToneBadge } from '../../../components/Badge';
import { useApi } from '../../../core/useApi';
import { fmtDate, fmtMinutes } from '../../../core/format';
import * as svc from '../../../services/attendance63';
import type { LateSummary } from '../../../models/attendance63';

const short = (d: string) => {
  const t = new Date(`${d}T00:00:00`);
  return Number.isNaN(t.getTime()) ? d : t.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
};
const times = (n: number, w = 'day') => `${n} ${w}${n === 1 ? '' : 's'}`;

/** Employee page → Attendance: this pay period's late picture (same counting as payroll). Batch 63 / 63c. */
export function LateCard({ employeeId }: { employeeId: number }) {
  const q = useApi(() => svc.lateSummary(employeeId), [employeeId]);
  const d = q.data;
  if (!d || (d.days.length === 0 && d.mode === 'NONE')) return null;
  return (
    <div className={`late-card ${d.next_late_is_penalty ? 'warn' : ''}`}>
      <div className="late-card-head">
        <span className="late-card-ic"><Clock size={16} /></span>
        <div>
          <b>Late this pay period</b>
          <div className="small muted">{fmtDate(d.period_start)} to {fmtDate(d.period_end)} · {ruleText(d)}</div>
        </div>
        {d.mode === 'COUNT_RULE' && d.next_late_is_penalty && <ToneBadge tone="bad">Next late day is deducted</ToneBadge>}
      </div>
      <div className="late-card-stats">
        <Stat label="Late days" value={String(d.days.length)} />
        <Stat label="Late time" value={d.late_minutes ? fmtMinutes(d.late_minutes) : '0'} />
        <Stat label="Overtime" value={d.overtime_minutes ? fmtMinutes(d.overtime_minutes) : '0'} />
        {d.mode === 'COUNT_RULE' && <>
          <Stat label="Counted" value={String(d.counted_late_days ?? 0)} />
          <Stat label={d.late_penalty === 'FULL_DAY' ? 'Full days cut' : 'Half days cut'} value={String(d.penalty_count ?? 0)} tone={(d.penalty_count ?? 0) > 0 ? 'bad' : undefined} />
          <Stat label="Free late days left" value={String(d.free_left ?? 0)} />
        </>}
        {(d.overtime_used_for_late ?? 0) > 0 && <Stat label="Overtime used on late" value={fmtMinutes(d.overtime_used_for_late ?? 0)} />}
        {d.mode === 'PER_MINUTE' && d.late_minutes_after_overtime != null && <Stat label="Minutes to deduct" value={fmtMinutes(d.late_minutes_after_overtime)} tone={d.late_minutes_after_overtime > 0 ? 'bad' : undefined} />}
      </div>
      {(d.penalty_days?.length ?? 0) > 0 && <div className="small">{d.late_penalty === 'FULL_DAY' ? 'Full day' : 'Half day'} (late rule): {d.penalty_days!.map(short).join(', ')}</div>}
      {(d.covered_by_overtime?.length ?? 0) > 0 && <div className="small muted">Late cancelled by overtime: {d.covered_by_overtime!.map(short).join(', ')}</div>}
    </div>
  );
}

function ruleText(d: LateSummary) {
  const ot = d.overtime_covers_late ? ` Overtime (${d.late_ot_basis === 'SAME_DAY' ? 'same day' : 'whole pay period'}) cancels late.` : '';
  if (d.mode === 'COUNT_RULE') return `${times(d.late_free_count)} allowed, then ${d.late_penalty === 'FULL_DAY' ? 'a full day' : 'a half day'} is cut.${ot}`;
  if (d.mode === 'PER_MINUTE') return `Late minutes are deducted.${ot}`;
  return `Recorded only, not deducted.${ot}`;
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: 'bad' }) {
  return <div className="late-stat"><span className="small muted">{label}</span><b className={tone === 'bad' ? 'text-bad' : ''}>{value}</b></div>;
}
