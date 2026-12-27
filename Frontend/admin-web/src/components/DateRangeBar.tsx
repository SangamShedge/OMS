import { presetRange } from '../core/helpers';
import type { RangePreset } from '../core/helpers';
import { apiDate } from '../core/format';

export interface DateRange { preset: RangePreset; from_date: string; to_date: string }

/** The starting value: a preset (never "all time"). */
export const rangeOf = (p: Exclude<RangePreset, 'custom'>): DateRange => ({ preset: p, ...presetRange(p) });

/** Same order everywhere: short ranges first, then the calendar ones. */
const PRESETS: { id: Exclude<RangePreset, 'custom'>; label: string }[] = [
  { id: 'today', label: 'Today' }, { id: 'yesterday', label: 'Yesterday' },
  { id: 'lastSevenDays', label: 'Last 7 days' }, { id: 'lastThirtyDays', label: 'Last 30 days' },
  { id: 'thisMonth', label: 'This month' }, { id: 'lastMonth', label: 'Last month' },
];

/**
 * Today / Yesterday / Last 7 days / Last 30 days / This month / Last month / Custom.
 * Underneath the page always sends from_date and to_date. `showLastSevenDays` is kept for old callers (always shown now).
 */
export function DateRangeBar({ value, onChange, maxToday }: { value: DateRange; onChange: (v: DateRange) => void; maxToday?: boolean; showLastSevenDays?: boolean }) {
  const today = apiDate(new Date());
  // an old saved "Last week" still shows as selected
  const list = value.preset === 'lastWeek' ? [...PRESETS, { id: 'lastWeek' as const, label: 'Last week' }] : PRESETS;
  return (
    <div className="range-bar">
      <div className="segmented" role="group" aria-label="Date range">
        {list.map((p) => (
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

/**
 * For pages whose dates are optional (empty = any date): small chips next to the From / To boxes.
 * Any time · Last 7 days · Last 30 days · This month · Last month. The boxes stay for exact dates.
 */
export function QuickRange({ from, to, onChange, allowAll = true }: { from: string; to: string; onChange: (from: string, to: string) => void; allowAll?: boolean }) {
  const opts: { id: string; label: string; r: { from_date: string; to_date: string } }[] = [
    ...(allowAll ? [{ id: 'all', label: 'Any time', r: { from_date: '', to_date: '' } }] : []),
    ...(['lastSevenDays', 'lastThirtyDays', 'thisMonth', 'lastMonth'] as const).map((id) => ({ id, label: PRESETS.find((p) => p.id === id)!.label, r: presetRange(id) })),
  ];
  return (
    <div className="quick-range" role="group" aria-label="Quick date range">
      {opts.map((o) => {
        const on = o.r.from_date === from && o.r.to_date === to;
        return <button key={o.id} type="button" className={`qr-chip ${on ? "on" : ""}`} aria-pressed={on} onClick={() => onChange(o.r.from_date, o.r.to_date)}>{o.label}</button>;
      })}
    </div>
  );
}
