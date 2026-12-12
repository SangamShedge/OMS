import { presetRange } from '../core/helpers';
import type { RangePreset } from '../core/helpers';
import { apiDate } from '../core/format';

export interface DateRange { preset: RangePreset; from_date: string; to_date: string }

/** The starting value: a preset (never "all time"). */
export const rangeOf = (p: Exclude<RangePreset, 'custom'>): DateRange => ({ preset: p, ...presetRange(p) });

const PRESETS: { id: Exclude<RangePreset, 'custom'>; label: string }[] = [
  { id: 'today', label: 'Today' }, { id: 'yesterday', label: 'Yesterday' }, { id: 'lastWeek', label: 'Last week' }, { id: 'lastMonth', label: 'Last month' },
];

/** Today / Yesterday / Last week / Last month / Custom. Underneath the page always sends from_date and to_date. */
export function DateRangeBar({ value, onChange, maxToday, showLastSevenDays }: { value: DateRange; onChange: (v: DateRange) => void; maxToday?: boolean; showLastSevenDays?: boolean }) {
  const today = apiDate(new Date());
  return (
    <div className="range-bar">
      <div className="segmented" role="group" aria-label="Date range">
        {(showLastSevenDays ? [{ id: 'lastSevenDays' as const, label: 'Last 7 days' }, ...PRESETS] : PRESETS).map((p) => (
          <button key={p.id} className={value.preset === p.id ? 'active' : ''} aria-pressed={value.preset === p.id} onClick={() => onChange(rangeOf(p.id))}>{p.label}</button>
        ))}
        <button className={value.preset === 'custom' ? 'active' : ''} aria-pressed={value.preset === 'custom'} onClick={() => onChange({ ...value, preset: 'custom' })}>Custom</button>
      </div>
      {value.preset === 'custom' && (
        <span className="range-custom">
          <input type="date" className="input" aria-label="From date" value={value.from_date} max={maxToday ? today : undefined}
            onChange={(e) => onChange({ ...value, from_date: e.target.value, to_date: value.to_date < e.target.value ? e.target.value : value.to_date })} />
          <span className="muted">to</span>
          <input type="date" className="input" aria-label="To date" value={value.to_date} min={value.from_date} max={maxToday ? today : undefined}
            onChange={(e) => onChange({ ...value, to_date: e.target.value })} />
        </span>
      )}
    </div>
  );
}
