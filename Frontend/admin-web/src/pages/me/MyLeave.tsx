import { useEffect, useState } from 'react';
import { Plus, X } from 'lucide-react';
import { Card, PageHeader } from '../../components/Page';
import { Async } from '../../components/EmptyState';
import { DataTable } from '../../components/DataTable';
import { StatusBadge } from '../../components/Badge';
import { FilterBar, FilterSelect } from '../../components/FilterBar';
import { Modal } from '../../components/Modal';
import { DateField, SelectField, TextField } from '../../components/Field';
import { useToast } from '../../components/Toast';
import { useConfirm } from '../../components/ConfirmDialog';
import { useApi } from '../../core/useApi';
import { explain, fieldErrors } from '../../core/helpers';
import { fmtDate, num } from '../../core/format';
import type { FieldErrors } from '../../models/common';
import * as leave from '../../services/leave';
import * as svc from '../../services/self';
import './me.css';

/** My leave: balances, my requests (cancel while pending) and Apply. */
export default function MyLeave() {
  const toast = useToast(); const confirm = useConfirm();
  const [status, setStatus] = useState('');
  const bal = useApi(() => svc.myLeaveBalances(new Date().getFullYear()), []);
  const apps = useApi(() => svc.myLeaveApps(status || undefined), [status]);
  const [open, setOpen] = useState(false);
  async function cancel(id: number) {
    if (!(await confirm({ title: 'Cancel leave request', message: 'Cancel this pending request? The days go back to your balance.', confirmText: 'Cancel request', danger: true }))) return;
    const r = await svc.myLeaveCancel(id); toast.result(r); if (r.ok) { apps.reload(); bal.reload(); }
  }
  return (
    <div>
      <PageHeader title="My leave" subtitle="How much leave you have, and your requests."
        actions={<button className="btn btn-primary" onClick={() => setOpen(true)}><Plus size={16} /> Apply for leave</button>} />
      <Card>
        <h3>Balance for {new Date().getFullYear()}</h3>
        <Async loading={bal.loading} error={bal.error} hasData={!!bal.data} onRetry={bal.retry}>
          {(bal.data ?? []).length === 0 ? <div className="muted">No leave is allotted to you yet. HR sets this up at the start of the year.</div> : (
            <div className="me-bal">
              {(bal.data ?? []).map((b) => (
                <div key={b.id}>
                  <div className="name">{b.leave_type_name}</div>
                  <div className="avail">{num(b.available_days)}<small>days left</small></div>
                  <div className="meta">Used {num(b.used_days)}{num(b.pending_days) ? ` · ${num(b.pending_days)} waiting` : ''} · of {num(b.opening_balance) + num(b.allocated_days)}</div>
                </div>
              ))}
            </div>
          )}
        </Async>
      </Card>
      <Card flush>
        <FilterBar><b style={{ marginRight: 'auto' }}>My requests</b><FilterSelect value={status} onChange={setStatus} placeholder="Any status" options={[{ value: 'PENDING', label: 'Waiting' }, { value: 'APPROVED', label: 'Approved' }, { value: 'REJECTED', label: 'Rejected' }, { value: 'CANCELLED', label: 'Cancelled' }]} /></FilterBar>
        <Async loading={apps.loading} error={apps.error} hasData={!!apps.data} onRetry={apps.retry}>
          <DataTable rows={apps.data ?? []} rowKey={(a) => a.id} emptyTitle="No leave requests" emptyHint="Apply for leave and it appears here with its approval status." emptyAction={{ label: 'Apply for leave', onClick: () => setOpen(true) }}
            columns={[
              { header: 'Leave', render: (a) => <><b>{a.leave_type_name}</b><div className="small muted">{a.reason || ' '}</div></> },
              { header: 'Dates', render: (a) => a.start_date === a.end_date ? fmtDate(a.start_date) : `${fmtDate(a.start_date)} – ${fmtDate(a.end_date)}` },
              { header: 'Days', render: (a) => num(a.total_days), hideOnMobile: true },
              { header: 'Status', render: (a) => <><StatusBadge status={a.status} />{a.review_remarks && <div className="small muted">{a.review_remarks}</div>}</> },
            ]}
            actions={[{ label: 'Cancel request', icon: <X size={16} />, danger: true, inline: true, hidden: (a) => a.status !== 'PENDING', onClick: (a) => void cancel(a.id) }]} />
        </Async>
      </Card>
      <ApplyDialog open={open} onClose={() => setOpen(false)} onDone={() => { apps.reload(); bal.reload(); }} />
    </div>
  );
}

function ApplyDialog({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const types = useApi(() => (open ? leave.leaveTypeList() : Promise.resolve({ ok: true as const, status: 200, message: '', data: [], errors: {}, raw: {} })), [open]);
  const [f, setF] = useState({ type: '', start: '', end: '', reason: '' });
  const [errs, setErrs] = useState<FieldErrors>({}); const [top, setTop] = useState(''); const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) { setF({ type: '', start: '', end: '', reason: '' }); setErrs({}); setTop(''); } }, [open]);
  const opts = (types.data ?? []).filter((t) => t.is_active !== false && t.applies_to_me !== false).map((t) => ({ value: String(t.id), label: t.name }));
  const set = (k: keyof typeof f) => (v: string) => setF((p) => ({ ...p, [k]: v, ...(k === 'start' && (!p.end || p.end < v) ? { end: v } : {}) }));
  async function save() {
    const e: FieldErrors = {};
    if (!f.type) e.leave_type_id = 'Choose the type of leave.';
    if (!f.start) e.start_date = 'Choose the first day.';
    if (!f.end) e.end_date = 'Choose the last day.';
    if (f.start && f.end && f.end < f.start) e.end_date = 'The last day cannot be before the first.';
    if (!f.reason.trim()) e.reason = 'Write a short reason.';
    setErrs(e); setTop(''); if (Object.keys(e).length) return;
    setBusy(true);
    const r = await svc.myLeaveCreate({ leave_type_id: Number(f.type), start_date: f.start, end_date: f.end, reason: f.reason.trim() });
    setBusy(false);
    if (!r.ok) { setErrs(fieldErrors(r)); setTop(explain(r)); return; }
    toast.result(r); onDone(); onClose();
  }
  return (
    <Modal guard open={open} title="Apply for leave" onClose={onClose} width={520}
      footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn btn-primary" disabled={busy} onClick={() => void save()}>{busy ? 'Sending…' : 'Send request'}</button></>}>
      <div className="stack-sm">
        {top && <div className="err" role="alert">{top}</div>}
        <SelectField label="Leave type" required value={f.type} onChange={set('type')} options={opts} error={errs.leave_type_id} placeholder={types.loading ? 'Loading…' : 'Choose a type'} />
        <div className="form-2">
          <DateField label="From" required value={f.start} onChange={set('start')} error={errs.start_date} />
          <DateField label="To" required value={f.end} onChange={set('end')} error={errs.end_date} min={f.start || undefined} />
        </div>
        <TextField label="Reason" required multiline rows={3} value={f.reason} onChange={set('reason')} error={errs.reason} placeholder="For example: family function in my home town" maxLength={500} />
        <div className="hint">The number of days is worked out from your shift, weekly offs and holidays. Your approver is told straight away.</div>
      </div>
    </Modal>
  );
}
