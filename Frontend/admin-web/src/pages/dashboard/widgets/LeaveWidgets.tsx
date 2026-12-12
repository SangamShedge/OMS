import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { endOfMonth, endOfWeek, startOfMonth, startOfWeek } from 'date-fns';
import { Hourglass, Palmtree } from 'lucide-react';
import { Card } from '../../../components/Page';
import { Async } from '../../../components/EmptyState';
import { DonutCard, StatCard } from '../../../components/Charts';
import { useAuth } from '../../../core/auth';
import { useApi } from '../../../core/useApi';
import { apiDate, fmtDate } from '../../../core/format';
import * as svc from '../../../services/leave';

/**
 * Leave block of the dashboard. Sources: leave/applications/list/ with PENDING (the queue) and
 * with APPROVED over this week and this month (who is away, leave by type). Needs leave.view_all, leave.view_team or leave.approve.
 */
export function LeaveWidgets() {
  const { can } = useAuth();
  const nav = useNavigate();
  const now = new Date();
  const scope = can('leave.view_all') ? 'all' : 'team';
  const wFrom = startOfWeek(now, { weekStartsOn: 1 }), wTo = endOfWeek(now, { weekStartsOn: 1 });
  const mFrom = startOfMonth(now), mTo = endOfMonth(now);
  const from = apiDate(wFrom < mFrom ? wFrom : mFrom), to = apiDate(wTo > mTo ? wTo : mTo);
  const pending = useApi(() => svc.applicationList({ scope, status: 'PENDING' }), []);
  const approved = useApi(() => svc.applicationList({ scope, status: 'APPROVED', from_date: from, to_date: to }), []);

  const ap = approved.data?.items ?? [];
  const away = useMemo(() => ap.filter((a) => a.start_date <= apiDate(wTo) && a.end_date >= apiDate(wFrom)), [ap]); // eslint-disable-line react-hooks/exhaustive-deps
  const byType = useMemo(() => {
    const m = new Map<string, number>();
    ap.filter((a) => a.start_date <= apiDate(mTo) && a.end_date >= apiDate(mFrom)).forEach((a) => m.set(a.leave_type_name, (m.get(a.leave_type_name) ?? 0) + 1));
    return Array.from(m, ([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
  }, [ap]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <section className="dash-section">
      <h2 className="section-h">Leave</h2>
      <Async loading={pending.loading || approved.loading} error={pending.error || approved.error} hasData={!!pending.data && !!approved.data} onRetry={() => { pending.retry(); approved.retry(); }}>
        <div className="stat-grid">
          <StatCard icon={Hourglass} label="Waiting for approval" value={pending.data?.items.length ?? 0} tone={pending.data?.items.length ? 'warn' : 'ok'} onClick={() => nav('/leave/applications')} />
          <StatCard icon={Palmtree} label="Away this week" value={new Set(away.map((a) => a.employee)).size} tone="info" />
        </div>
        <div className="chart-grid">
          <DonutCard title="Approved leave by type" period="This month (applications)" data={byType} total={byType.reduce((n, d) => n + d.value, 0)} />
          <Card>
            <h3>Away this week</h3>
            {away.length === 0 ? <div className="muted" style={{ padding: '24px 0' }}>Nobody is on approved leave this week.</div> : (
              <div className="away-list">
                {away.slice(0, 8).map((a) => (
                  <div key={a.id} className="away-row"><b>{a.employee_name}</b><span className="muted small">{a.leave_type_name} · {a.start_date === a.end_date ? fmtDate(a.start_date) : `${fmtDate(a.start_date)} – ${fmtDate(a.end_date)}`}</span></div>
                ))}
                {away.length > 8 && <div className="muted small">…and {away.length - 8} more</div>}
              </div>
            )}
          </Card>
        </div>
      </Async>
    </section>
  );
}
