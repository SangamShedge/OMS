import { useState } from 'react';
import { ArrowRight, Eye } from 'lucide-react';
import { ApprovalSteps } from '../../components/ApprovalSteps';
import { StatusBadge } from '../../components/Badge';
import { DataTable } from '../../components/DataTable';
import { Async } from '../../components/EmptyState';
import { TextField } from '../../components/Field';
import { FilterBar, FilterSelect } from '../../components/FilterBar';
import { FileLink } from '../../components/FileLink';
import { Modal } from '../../components/Modal';
import { Banner, Card, PageHeader } from '../../components/Page';
import { ServerPager } from '../../components/ServerPager';
import { useToast } from '../../components/Toast';
import { useAuth } from '../../core/auth';
import { useApi } from '../../core/useApi';
import { fmtDateTime } from '../../core/format';
import { fieldErrors } from '../../core/helpers';
import * as svc from '../../services/employees';
import type { ChangeRequest } from '../../models/employees';

/** Profile corrections (batch 45): employees ask to fix their name, mobile, bank details and so on; HR checks old against new. */
export default function ChangeRequests() {
  const { canAny, profile } = useAuth();
  const [status, setStatus] = useState('PENDING');
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<ChangeRequest | null>(null);
  const q = useApi(() => svc.changeRequestList({ status: status || undefined, page }), [status, page]);
  const canReview = canAny(['employee.approve_change', 'employee.approve_change_final']);
  const rows = q.data?.items ?? [];
  return (
    <div className="emp-page">
      <PageHeader title="Profile corrections" subtitle="Changes employees asked for. An approved change is applied at once." />
      <Card flush>
        <FilterBar>
          <FilterSelect value={status} onChange={(v) => { setStatus(v); setPage(1); }} placeholder="All requests"
            options={[{ value: 'PENDING', label: 'Waiting' }, { value: 'APPROVED', label: 'Approved' }, { value: 'REJECTED', label: 'Rejected' }, { value: 'CANCELLED', label: 'Withdrawn' }]} />
        </FilterBar>
        <Async loading={q.loading} error={q.error} hasData={!!q.data} onRetry={q.retry}>
          <DataTable rows={rows} rowKey={(r) => r.id} onRowClick={setOpen} emptyTitle="No requests" emptyHint="Corrections that employees send from the app appear here."
            columns={[
              { header: 'Employee', render: (r) => <><b>{r.employee.name}</b><div className="small muted">{r.employee.employee_code}</div></> },
              { header: 'Asked to change', render: (r) => r.changes.map((c) => c.label).join(', ') },
              { header: 'Sent', render: (r) => fmtDateTime(r.created_at), hideOnMobile: true },
              { header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
            ]}
            actions={[{ label: 'Open', icon: <Eye size={16} />, inline: true, onClick: setOpen }]} />
          <ServerPager pagination={q.data?.pagination} page={page} onPage={setPage} noun="requests" />
        </Async>
      </Card>
      <ReviewDialog req={open} canReview={canReview && open?.employee.id !== profile?.employee?.id} onClose={() => setOpen(null)} onDone={() => { setOpen(null); q.reload(); }} />
    </div>
  );
}

function ReviewDialog({ req, canReview, onClose, onDone }: { req: ChangeRequest | null; canReview: boolean; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [note, setNote] = useState(''); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const [shown, setShown] = useState<number | null>(null);
  if ((req?.id ?? null) !== shown) { setShown(req?.id ?? null); setNote(''); setErr(''); }
  if (!req) return null;
  const pending = req.status === 'PENDING';
  async function decide(approve: boolean) {
    if (!req) return;
    if (!approve && !note.trim()) { setErr('Write a short reason for rejecting.'); return; }
    setBusy(true); const r = await svc.changeRequestReview(req.id, approve, note.trim()); setBusy(false);
    if (r.ok) { toast.result(r); onDone(); } else { setErr(fieldErrors(r).review_note ?? r.message); toast.result(r); }
  }
  return (
    <Modal open title={`Correction · ${req.employee.name}`} onClose={onClose} width={640}
      footer={pending && canReview ? <>
        <button className="btn" onClick={onClose}>Close</button>
        <button className="btn btn-danger" disabled={busy} onClick={() => void decide(false)}>Reject</button>
        <button className="btn btn-primary" disabled={busy} onClick={() => void decide(true)}>Approve and apply</button>
      </> : <button className="btn" onClick={onClose}>Close</button>}>
      <div className="stack">
        <div className="table-wrap"><table className="table small">
          <thead><tr><th>Field</th><th>Now</th><th /><th>Asked</th></tr></thead>
          <tbody>{req.changes.map((c) => <tr key={c.field}><td>{c.label}</td><td>{c.old ?? '—'}</td><td><ArrowRight size={14} /></td><td><b>{c.new ?? '—'}</b></td></tr>)}</tbody>
        </table></div>
        <div><span className="muted small">Reason given</span><div>{req.reason || '—'}</div></div>
        {req.proof && <div><span className="muted small">Proof</span><div><FileLink file={req.proof}>Open proof</FileLink></div></div>}
        <ApprovalSteps approval={req.approval} />
        {!pending && <div className="small muted"><StatusBadge status={req.status} /> {req.reviewed_by_name ? `by ${req.reviewed_by_name}` : ''} {req.review_note ? `· ${req.review_note}` : ''}</div>}
        {pending && !canReview && <Banner>You can view this request. Only people with the correction approval permission can decide it, and not on their own request.</Banner>}
        {pending && canReview && <TextField label="Note (needed to reject)" multiline rows={2} value={note} onChange={(v) => { setNote(v); setErr(''); }} error={err} />}
      </div>
    </Modal>
  );
}
