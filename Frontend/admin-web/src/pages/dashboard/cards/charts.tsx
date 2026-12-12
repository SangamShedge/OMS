import type { ReactNode } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Card } from '../../../components/Page';
import { useTheme } from '../../../core/theme';
import type { ApiChartData } from '../../../models/dashboard';

/** "IN_PROGRESS" -> "In progress" (status codes come straight from the server). */
export const nice = (s: string) => { const t = s.replace(/_/g, ' ').toLowerCase(); return t.charAt(0).toUpperCase() + t.slice(1); };
/** 1,25,000 -> "1.25L" style short money for axes and tiles. */
export const short = (n: number) => n >= 1e7 ? `${(n / 1e7).toFixed(1)}Cr` : n >= 1e5 ? `${(n / 1e5).toFixed(1)}L` : n >= 1e3 ? `${(n / 1e3).toFixed(1)}k` : String(n);

/** A dashboard card: title, optional right-hand slot, optional "could not load" state for a failed widget. */
export function Panel({ title, hint, right, failed, className = '', children }: { title: string; hint?: string; right?: ReactNode; failed?: boolean; className?: string; children: ReactNode }) {
  return (
    <Card className={`dash-card ${className}`}>
      <div className="dash-card-head"><div><h3>{title}</h3>{hint && <div className="period">{hint}</div>}</div>{right}</div>
      {failed ? <div className="muted small" style={{ padding: '18px 0' }}>Could not load this card. Refresh to try again.</div> : children}
    </Card>
  );
}

export function Tile({ label, value, tone = 'neutral', onClick }: { label: string; value: ReactNode; tone?: 'neutral' | 'good' | 'warn' | 'bad' | 'info'; onClick?: () => void }) {
  const inner = <><span className="tile-label">{label}</span><b className="tile-val">{value}</b></>;
  return onClick ? <button type="button" className={`d-tile tone-${tone}`} onClick={onClick}>{inner}</button> : <div className={`d-tile tone-${tone}`}>{inner}</div>;
}

/** Chart from the server's chart shape ({type, labels, series}). Any number of series, theme colours. */
export function ApiChart({ chart, height = 220, money = false, stacked = false }: { chart: ApiChartData; height?: number; money?: boolean; stacked?: boolean }) {
  const { chart: colors } = useTheme();
  const rows = chart.labels.map((l, i) => ({ name: l, ...Object.fromEntries(chart.series.map((s) => [s.name, s.data[i] ?? 0])) }));
  const empty = rows.length === 0 || chart.series.every((s) => s.data.every((v) => !v));
  if (empty) return <div className="muted small" style={{ padding: '28px 0', textAlign: 'center' }}>Nothing to show yet.</div>;
  const fmt = (v: unknown) => (money ? short(Number(v)) : String(v));
  const multi = chart.series.length > 1;
  const common = { data: rows, margin: { top: 6, right: 8, left: -12, bottom: 0 } };
  const axes = <>
    <CartesianGrid vertical={false} stroke="var(--border)" />
    <XAxis dataKey="name" tickLine={false} axisLine={false} fontSize={11} interval="preserveStartEnd" minTickGap={18} />
    <YAxis allowDecimals={false} tickLine={false} axisLine={false} fontSize={11} tickFormatter={fmt} />
    <Tooltip formatter={(v) => fmt(v)} contentStyle={{ borderRadius: 10, border: '1px solid var(--border)', fontSize: 12 }} cursor={{ fill: 'var(--accent-soft)' }} />
    {multi && <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />}
  </>;
  return (
    <ResponsiveContainer width="100%" height={height}>
      {chart.type === 'line' ? (
        <LineChart {...common}>{axes}{chart.series.map((s, i) => <Line key={s.name} type="monotone" dataKey={s.name} stroke={colors[i % 6]} strokeWidth={2.2} dot={false} activeDot={{ r: 4 }} />)}</LineChart>
      ) : (
        <BarChart {...common}>{axes}{chart.series.map((s, i) => <Bar key={s.name} dataKey={s.name} fill={colors[i % 6]} radius={[5, 5, 0, 0]} maxBarSize={36} stackId={stacked ? 'a' : undefined} />)}</BarChart>
      )}
    </ResponsiveContainer>
  );
}

/** Donut + legend from { label: count }. Zero slices are dropped. */
export function Ring({ data, center, size = 150 }: { data: { name: string; value: number }[]; center?: ReactNode; size?: number }) {
  const { chart } = useTheme();
  const slices = data.filter((d) => d.value > 0);
  if (!slices.length) return <div className="muted small" style={{ padding: '24px 0', textAlign: 'center' }}>Nothing to show yet.</div>;
  return (
    <div className="ring-row">
      <div className="ring-wrap" style={{ width: size, height: size }}>
        <PieChart width={size} height={size}>
          <Pie data={slices} dataKey="value" nameKey="name" innerRadius={size * 0.33} outerRadius={size * 0.5} paddingAngle={2} stroke="none">
            {slices.map((s, i) => <Cell key={s.name} fill={chart[i % 6]} />)}
          </Pie>
          <Tooltip contentStyle={{ borderRadius: 10, border: '1px solid var(--border)', fontSize: 12 }} />
        </PieChart>
        {center != null && <div className="ring-center">{center}</div>}
      </div>
      <div className="legend">
        {slices.map((s, i) => <div className="legend-item" key={s.name}><span className="sw" style={{ background: chart[i % 6] }} /><span>{s.name}</span><span className="n">{s.value}</span></div>)}
      </div>
    </div>
  );
}
export const ringOf = (m: Record<string, number>) => Object.entries(m).map(([k, v]) => ({ name: nice(k), value: v }));
