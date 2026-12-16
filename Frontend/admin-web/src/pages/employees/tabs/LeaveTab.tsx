import { useState } from 'react';
import { Card } from '../../../components/Page';
import { Async } from '../../../components/EmptyState';
import { useAuth } from '../../../core/auth';
import { useApi } from '../../../core/useApi';
import * as svc from '../../../services/leave';
import type { LeaveApplication } from '../../../models/leave';
import { ApplicationTable, ReviewDialog } from '../../leave/LeaveApplications';
import { CapNote } from '../../../components/CapNote';

/** Employee page → Leave tab: this year's balances and every application of this employee. */
export function LeaveTab({ employeeId }: { employeeId: number }) {
  const { can } = useAuth();
  const scope = can('leave.view_all') ? 'all' : 'team';
  const year = new Date().getFullYear();
  const bal = useApi(() => svc.balanceList({ scope, employee_id: employeeId, leave_year: year }), [employeeId, scope]);
  const apps = useApi(() => svc.applicationList({ scope, employee_id: employeeId }), [employeeId, scope]);
  const [open, setOpen] = useState<LeaveApplication | null>(null);
  const canReview = can('leave.approve');
  return (
    <div className="stack">
      <Async loading={bal.loading} error={bal.error} hasData={!!bal.data} onRetry={bal.retry}><CapNote raw={bal.raw} what="leave balances" hint="Pick a year to see the rest." />
        <div className="section-title"><h3>Leave balances {year}</h3></div>
        {(bal.data?.items ?? []).length === 0 ? <Card><div className="muted">No leave balances for {year} yet. Use More › Set up leave balances.</div></Card> :
        <div className="bal-grid">
          {(bal.data?.items ?? []).map((b) => {
            const total = Number(b.opening_balance || 0) + Number(b.allocated_days || 0);
            const used = Number(b.used_days || 0); const pending = Number(b.pending_days || 0);
            const pct = total > 0 ? Math.min(100, Math.round(100 * (used + pending) / total)) : 0;
            return <Card key={b.id} className="bal-card">
              <div className="bal-head"><b>{b.leave_type_name}</b><span className="small muted">of {total} days</span></div>
              <div className="bal-num">{Number(b.available_days)}<span> days left</span></div>
              <div className="bal-bar" aria-label={`${used} used, ${pending} pending of ${total}`}>
                <i className="used" style={{ width: `${total ? (100 * used) / total : 0}%` }} />
                <i className="pending" style={{ width: `${total ? (100 * pending) / total : 0}%` }} />
              </div>
              <div className="bal-legend"><span><i className="used" />{used} used</span><span><i className="pending" />{pending} pending</span><span className="muted">{pct}% of the year’s leave</span></div>
            </Card>;
          })}
        </div>}
      </Async>
      <Card flush>
        <h3 className="card-pad" style={{ paddingBottom: 8 }}>Leave applications</h3>
        <Async loading={apps.loading} error={apps.error} hasData={!!apps.data} onRetry={apps.retry}>
          <ApplicationTable rows={apps.data?.items ?? []} onOpen={setOpen} canReview={canReview} hideEmployee />
        </Async>
      </Card>
      <ReviewDialog app={open} canReview={canReview} onClose={() => setOpen(null)} onDone={() => { setOpen(null); apps.reload(); bal.reload(); }} />
    </div>
  );
}
