import { num } from '../../core/format';
import type { Breakdown } from '../../models/payroll';

const shortDate = (d: string) => {
  const t = new Date(`${d}T00:00:00`);
  return Number.isNaN(t.getTime()) ? d : t.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
};
const list = (ds: string[]) => ds.map(shortDate).join(', ');

/** Small lines under a payslip: late rule, overtime used against late, weekly-off credit. */
export function AttendanceAdjustments({ breakdown }: { breakdown?: Breakdown | null }) {
  if (!breakdown) return null;
  const offset = breakdown.late_overtime_adjusted_minutes ?? 0;
  const credit = num(breakdown.weekly_off_credit_days);
  const rule = breakdown.late_rule;
  const pen = rule?.penalty_days ?? [];
  const covered = rule?.covered_by_overtime ?? [];
  const sameDay = (breakdown.late_overtime_basis ?? '').endsWith('SAME_DAY');
  if (offset <= 0 && credit <= 0 && !pen.length && !covered.length) return null;

  return (
    <div className="small muted">
      {pen.length > 0 && <div>{rule?.penalty === 'FULL_DAY' ? 'Full day' : 'Half day'} (late rule): {list(pen)}</div>}
      {rule && <div>{rule.late_days} late day{rule.late_days === 1 ? '' : 's'} · {rule.free_used} allowed free ({rule.free} per pay period)</div>}
      {covered.length > 0 && <div>Late cancelled by overtime: {list(covered)}</div>}
      {offset > 0 && <div>
        {offset} overtime min used to cancel late ({sameDay ? 'same day' : 'whole pay period'}; not paid as overtime)
        {breakdown.late_penalty_mode !== 'COUNT_RULE' && <> · {breakdown.late_minutes_after_adjustment ?? '—'} min late and {breakdown.overtime_minutes_after_adjustment ?? '—'} min overtime remaining</>}
      </div>}
      {credit > 0 && <div>Weekly-off credit {credit} of {breakdown.absent_days_before_adjustment} absent days</div>}
    </div>
  );
}
