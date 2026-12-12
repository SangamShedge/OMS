import type { ReactNode } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { LucideIcon } from 'lucide-react';
import { Card } from './Page';
import { useTheme } from '../core/theme';

export interface Datum { name: string; value: number }

function Tip({ active, payload, label }: { active?: boolean; payload?: { value: number; name?: string }[]; label?: string }) {
  if (!active || !payload?.length) return null;
  return <div className="chart-tip"><b>{label ?? payload[0].name}</b>: {payload[0].value}</div>;
}

function Empty() {
  return <div className="muted" style={{ padding: '36px 0', textAlign: 'center' }}>No data to show yet.</div>;
}

export function StatCard({ icon: Icon, label, value, tone = 'accent', onClick }: {
  icon: LucideIcon; label: string; value: ReactNode; tone?: 'accent' | 'ok' | 'warn' | 'danger' | 'info'; onClick?: () => void;
}) {
  const colors: Record<string, [string, string]> = {
    accent: ['var(--accent-soft)', 'var(--accent-ink)'],
    ok: ['var(--success-soft)', 'var(--success)'], warn: ['var(--warn-soft)', 'var(--warn)'],
    danger: ['var(--danger-soft)', 'var(--danger)'], info: ['var(--info-soft)', 'var(--info)'],
  };
  const [bg, fg] = colors[tone];
  const body = (
    <Card hover className={`stat-card stat-tone-${tone}`}>
      <span className="ico" style={{ background: bg, color: fg }}><Icon size={22} /></span>
      <div><div className="muted small">{label}</div><div className="val">{value}</div></div>
    </Card>
  );
  return onClick ? <div role="button" tabIndex={0} style={{ cursor: 'pointer' }} onClick={onClick}
    onKeyDown={(e) => { if (e.key === 'Enter') onClick(); }}>{body}</div> : body;
}

function ChartShell({ title, period, total, children }: { title: string; period?: string; total?: ReactNode; children: ReactNode }) {
  return (
    <Card className="chart-card">
      <div className="chart-head">
        <div><h3>{title}</h3>{period && <div className="period">{period}</div>}</div>
        {total != null && <div className="total">{total}</div>}
      </div>
      {children}
    </Card>
  );
}

export function BarCard({ title, period, data, total }: { title: string; period?: string; data: Datum[]; total?: ReactNode }) {
  const { chart } = useTheme();
  return (
    <ChartShell title={title} period={period} total={total}>
      {data.length === 0 ? <Empty /> : (
        <ResponsiveContainer width="100%" height={240}>
          <BarChart data={data} margin={{ top: 4, right: 4, left: -16, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--border)" />
            <XAxis dataKey="name" tickLine={false} axisLine={false} fontSize={12} interval={0} />
            <YAxis allowDecimals={false} tickLine={false} axisLine={false} fontSize={12} />
            <Tooltip content={<Tip />} cursor={{ fill: 'var(--accent-soft)', stroke: 'none' }} />
            <Bar dataKey="value" fill={chart[0]} radius={[6, 6, 0, 0]} maxBarSize={44} />
          </BarChart>
        </ResponsiveContainer>
      )}
    </ChartShell>
  );
}

export function LineCard({ title, period, data, total }: { title: string; period?: string; data: Datum[]; total?: ReactNode }) {
  const { chart } = useTheme();
  return (
    <ChartShell title={title} period={period} total={total}>
      {data.length === 0 ? <Empty /> : (
        <ResponsiveContainer width="100%" height={240}>
          <LineChart data={data} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--border)" />
            <XAxis dataKey="name" tickLine={false} axisLine={false} fontSize={12} />
            <YAxis allowDecimals={false} tickLine={false} axisLine={false} fontSize={12} />
            <Tooltip content={<Tip />} />
            <Line type="monotone" dataKey="value" stroke={chart[0]} strokeWidth={2.5} dot={{ r: 3 }} activeDot={{ r: 5 }} />
          </LineChart>
        </ResponsiveContainer>
      )}
    </ChartShell>
  );
}

/** Max 6 slices: the rest are grouped into "Other" so colours never repeat. */
export function DonutCard({ title, period, data, total }: { title: string; period?: string; data: Datum[]; total?: ReactNode }) {
  const { chart } = useTheme();
  const clean = data.filter((d) => d.value > 0).sort((a, b) => b.value - a.value);
  const slices = clean.length > 6
    ? [...clean.slice(0, 5), { name: 'Other', value: clean.slice(5).reduce((s, d) => s + d.value, 0) }]
    : clean;
  return (
    <ChartShell title={title} period={period} total={total}>
      {slices.length === 0 ? <Empty /> : (
        <div className="donut-row">
          <PieChart width={170} height={170}>
            <Pie data={slices} dataKey="value" nameKey="name" innerRadius={52} outerRadius={80} paddingAngle={2} stroke="none">
              {slices.map((s, i) => <Cell key={s.name} fill={chart[i % 6]} />)}
            </Pie>
            <Tooltip content={<Tip />} />
          </PieChart>
          <div className="legend">
            {slices.map((s, i) => (
              <div className="legend-item" key={s.name}><span className="sw" style={{ background: chart[i % 6] }} /><span>{s.name}</span><span className="n">{s.value}</span></div>
            ))}
          </div>
        </div>
      )}
    </ChartShell>
  );
}
