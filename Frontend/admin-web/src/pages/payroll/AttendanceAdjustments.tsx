import { num } from '../../core/format';
import type { Breakdown } from '../../models/payroll';

export function AttendanceAdjustments({ breakdown }: { breakdown?: Breakdown | null }) {
  if (!breakdown) return null;
  const offset = breakdown.late_overtime_adjusted_minutes ?? 0;
  const credit = num(breakdown.weekly_off_credit_days);
  if (offset <= 0 && credit <= 0) return null;

  return (
    <div className="small muted">
      {credit > 0 && <div>Weekly-off credit {credit} of {breakdown.absent_days_before_adjustment} absent days</div>}
      {offset > 0 && <div>
        Late / overtime offset {offset} min · {breakdown.late_minutes_after_adjustment ?? '—'} min late and {breakdown.overtime_minutes_after_adjustment ?? '—'} min overtime remaining
      </div>}
    </div>
  );
}
