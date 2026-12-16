import { ArrowRight } from 'lucide-react';
import { Card } from '../../components/Page';
import { Async, EmptyState } from '../../components/EmptyState';
import { FileLink } from '../../components/FileLink';
import { useApi } from '../../core/useApi';
import { fmtDate } from '../../core/format';
import * as svc from '../../services/employees';

/** Batch 46: promotions, transfers, manager and type changes, newest first. */
export function HistoryTab({ employeeId, version }: { employeeId: number; version: number }) {
  const q = useApi(() => svc.jobHistory(employeeId), [employeeId, version]);
  const rows = q.data ?? [];
  return (
    <Async loading={q.loading} error={q.error} hasData={!!q.data} onRetry={q.retry}>
      <Card>
        {rows.length === 0 ? <EmptyState title="No history yet" hint="Promotions, transfers and other job changes appear here." /> : (
          <ol className="job-timeline">
            {rows.map((r, i) => (
              <li key={r.id ?? `j${i}`}>
                <span className="dot" aria-hidden="true" />
                <div className="jt-head"><b>{r.event_label}</b><span className="muted small">{fmtDate(r.effective_date)}</span></div>
                {r.changes.map((c) => <div key={c.field} className="jt-change small"><span className="muted">{c.label}:</span> {c.old ?? '—'} <ArrowRight size={12} /> <b>{c.new ?? '—'}</b></div>)}
                {r.note && <div className="small">{r.note}</div>}
                {r.letter && <div className="small"><FileLink file={r.letter}>Letter</FileLink></div>}
                {r.created_by_name && <div className="small muted">by {r.created_by_name}</div>}
              </li>
            ))}
          </ol>
        )}
      </Card>
    </Async>
  );
}
