import { useEffect, useMemo, useState } from 'react';
import { ApprovalSteps, approvalHint } from '../../components/ApprovalSteps';
import { useSearchParams } from 'react-router-dom';
import { decodeId } from '../../core/idcode';
import { Check, Eye, Plus, Undo2, X } from 'lucide-react';
import { PageHeader, Card, KeyValues } from '../../components/Page';
import { Async } from '../../components/EmptyState';
import { DataTable } from '../../components/DataTable';
import { FilterBar, FilterSelect, ScopeSwitch } from '../../components/FilterBar';
import { StatusBadge } from '../../components/Badge';
import { Modal } from '../../components/Modal';
import { DateField, TextField, TimeField } from '../../components/Field';
import { useConfirm } from '../../components/ConfirmDialog';
import { DateRangeBar, rangeOf } from '../../components/DateRangeBar';
import type { DateRange } from '../../components/DateRangeBar';
import { EmployeeFilter, EmployeeSelect } from '../../components/EmployeePicker';
import { useToast } from '../../components/Toast';
import { useAuth } from '../../core/auth';
import { useApi } from '../../core/useApi';
import { allowedScopes } from '../../core/helpers';
import { apiDate, fmtDate, fmtDateTime, fmtTime } from '../../core/format';
import * as svc from '../../services/attendance';
import type { Correction } from '../../models/attendance';
import './attendance.css';
import { CapNote } from '../../components/CapNote';

const FIELD: Record<string, string> = { CHECK_IN: 'Check in time', CHECK_OUT: 'Check out time', STATUS: 'Attendance status' };
const pretty = (s: string) => s.replace(/_/g, ' ').toLowerCase().replace(/^\w/, (c) => c.toUpperCase());
const val = (c: Correction, v: string | null) => (!v ? '—' : c.field_name === 'STATUS' ? pretty(v) : fmtDateTime(v));

/** A missed-day request is two corrections (check in + check out) on one record; show and review them as one row. */
interface Row { main: Correction; pair?: Correction }
function groupPairs(items: Correction[]): Row[] {
  const used = new Set<number>(); const rows: Row[] = [];
  for (const c of items) {
    if (used.has(c.id)) continue;
    const mate = c.field_name === 'STATUS' ? undefined : items.find((o) => o.id !== c.id && !used.has(o.id) && o.attendance === c.attendance && o.status === c.status
      && o.field_name !== 'STATUS' && o.field_name !== c.field_name && o.requested_by === c.requested_by && Math.abs(new Date(o.created_at).getTime() - new Date(c.created_at).getTime()) < 10000);
    used.add(c.id); if (mate) used.add(mate.id);
    const inn = mate && c.field_name === 'CHECK_OUT' ? mate : c; const out = mate && c.field_name === 'CHECK_OUT' ? c : mate;
    rows.push(mate ? { main: inn, pair: out } : { main: c });
  }
  return rows;
}

export default function Corrections() {
  const { can, profile } = useAuth();
  const toast = useToast();
  const scopes = useMemo(() => allowedScopes(can, { all: 'attendance.view_all', team: 'attendance.view_team', self: 'attendance.view_self' }, !!profile?.employee), [can, profile]);
  const [scope, setScope] = useState<string>(scopes[0].value);
  const [status, setStatus] = useState('PENDING');
  const [range, setRange] = useState<DateRange>(rangeOf('lastMonth'));
  const [emp, setEmp] = useState('');
  const confirm = useConfirm();
  const [open, setOpen] = useState<Row | null>(null);
  const [asking, setAsking] = useState(false);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const canReview = can('attendance.approve_correction');
  // the pending queue is shown in full; other statuses are limited by the date range
  const useDates = status !== 'PENDING';

  const list = useApi(() => svc.correctionList({
    scope, status: status || undefined, employee_id: emp ? Number(emp) : undefined,
    ...(useDates ? { from_date: range.from_date, to_date: range.to_date } : {}),
  }), [scope, status, emp, range.from_date, range.to_date, useDates]);

  const rows = useMemo(() => groupPairs(list.data?.items ?? []), [list.data]);
  function show(c: Correction) { setOpen(rows.find((r) => r.main.id === c.id || r.pair?.id === c.id) ?? { main: c }); setNote(''); }
  // A notification link (?focus=<id>) opens that request in the pending queue; if it is no longer pending, say so.
  const [sp, setSp] = useSearchParams();
  const focus = decodeId(sp.get('focus') ?? undefined);
  useEffect(() => {
    if (!focus || !list.data) return;
    const n = new URLSearchParams(sp); n.delete('focus'); setSp(n, { replace: true });
    const c = list.data.items.find((x) => x.id === focus);
    if (c) { show(c); return; }
    // Not in the pending list (already reviewed, or another scope): look through every status and scope before giving up.
    void (async () => {
      for (const s of scopes) {
        const r = await svc.correctionList({ scope: s.value, from_date: '2000-01-01', to_date: '2100-12-31' });
        const f = r.data?.items.find((x) => x.id === focus);
        if (f) { show(f); if (f.status !== 'PENDING') toast.ok(`This request was already ${f.status.toLowerCase()}.`); return; }
      }
      toast.err('This request could not be found. It may have been removed.');
    })();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus, list.data]);
  async function review(approve: boolean) {
    if (!open) return;
    setBusy(true);
    const r = await svc.correctionReview(open.main.id, approve, note.trim());
    setBusy(false);
    toast.result(r);
    if (r.ok) { setOpen(null); list.reload(); }
  }

  async function withdraw(row: Row) {
    if (!(await confirm({ title: 'Withdraw request', message: row.pair ? `Withdraw your missed-day request for ${fmtDate(row.main.work_date)}? Both the check in and check out are removed.` : `Withdraw your request for ${fmtDate(row.main.work_date)}?`, confirmText: 'Withdraw', danger: true }))) return;
    const r = await svc.correctionCancel(row.main.id); toast.result(r); if (r.ok) { setOpen(null); list.reload(); }
  }
  const canAsk = scopes.some((x) => x.value === 'self') || can('attendance.correct');
  const isPending = open?.main.status === 'PENDING';

  return (
    <div className="att-page">
      <PageHeader title="Attendance corrections" subtitle="Requests to fix a check in, check out or status. Approving changes the attendance record and recalculates it."
        actions={canAsk ? <button className="btn btn-primary" onClick={() => setAsking(true)}><Plus size={16} /> Request missed day</button> : undefined} />
      <Card flush>
        <FilterBar>
          <ScopeSwitch options={scopes} value={scope} onChange={setScope} />
          <FilterSelect value={status} onChange={setStatus} placeholder="All statuses"
            options={[{ value: 'PENDING', label: 'Pending' }, { value: 'APPLIED', label: 'Applied' }, { value: 'REJECTED', label: 'Rejected' }, { value: 'APPROVED', label: 'Approved' }]} />
          {useDates && <DateRangeBar value={range} onChange={setRange} />}
          <EmployeeFilter value={emp} onChange={setEmp} />
        </FilterBar>
        <Async loading={list.loading} error={list.error} hasData={!!list.data} onRetry={list.retry}><CapNote raw={list.raw} what="corrections" hint="Narrow the dates, status or employee to see the rest." />
          <DataTable rows={rows} rowKey={(r) => r.main.id} onRowClick={(r) => { setOpen(r); setNote(''); }}
            emptyTitle={status === 'PENDING' ? 'Nothing waiting for review' : 'No corrections found'} emptyHint="Employees send corrections from the mobile app."
            columns={[
              { header: 'Employee', render: ({ main: c }) => <><b>{c.employee_name}</b><div className="small muted">{c.employee_code}</div></> },
              { header: 'Day', render: ({ main: c }) => fmtDate(c.work_date) },
              { header: 'Change', render: ({ main: c, pair }) => (pair ? 'Missed day (check in and out)' : FIELD[c.field_name] ?? c.field_name) },
              { header: 'From → To', render: ({ main: c, pair }) => (pair ? <b>{fmtTime(c.new_value)} – {fmtTime(pair.new_value)}</b> : <span>{val(c, c.old_value)} <span className="muted">→</span> <b>{val(c, c.new_value)}</b></span>), hideOnMobile: true },
              { header: 'Requested', render: ({ main: c }) => fmtDateTime(c.created_at), hideOnMobile: true },
              { header: 'Status', render: ({ main: c }) => <><StatusBadge status={c.status} />{approvalHint(c.approval) && <div className="small muted">{approvalHint(c.approval)}</div>}</> },
            ]}
            actions={[
              { label: canReview ? 'Review' : 'View', icon: canReview ? <Check size={16} /> : <Eye size={16} />, inline: true, onClick: (r) => { setOpen(r); setNote(''); } },
              { label: 'Withdraw', icon: <Undo2 size={16} />, danger: true, hidden: (r) => !(scope === 'self' && r.main.status === 'PENDING'), onClick: withdraw },
            ]} />
        </Async>
      </Card>

      <Modal open={!!open} title={open?.pair ? 'Missed day request' : 'Correction request'} onClose={() => setOpen(null)} width={560}
        footer={open && isPending && canReview ? <>
          {scope === 'self' && <button className="btn" disabled={busy} onClick={() => withdraw(open)}><Undo2 size={16} /> Withdraw</button>}
          <button className="btn btn-danger" disabled={busy} onClick={() => review(false)}><X size={16} /> Reject</button>
          <button className="btn btn-primary" disabled={busy} onClick={() => review(true)}><Check size={16} /> Approve</button></> : open && isPending && scope === 'self' ? <><button className="btn" onClick={() => setOpen(null)}>Close</button><button className="btn btn-danger" onClick={() => withdraw(open)}><Undo2 size={16} /> Withdraw request</button></> : <button className="btn" onClick={() => setOpen(null)}>Close</button>}>
        {open && (() => { const c = open.main, pr = open.pair; return (
          <div className="stack">
            <KeyValues rows={[
              ['Employee', `${c.employee_name} (${c.employee_code})`], ['Day', fmtDate(c.work_date)],
              ...(pr ? [['Request', 'The employee did not punch this day'] as [string, string], ['Check in', <b key="i">{fmtDateTime(c.new_value)}</b>] as [string, React.ReactNode], ['Check out', <b key="o">{fmtDateTime(pr.new_value)}</b>] as [string, React.ReactNode]]
                : [['Change', FIELD[c.field_name] ?? c.field_name] as [string, string], ['Current value', val(c, c.old_value)] as [string, string], ['Requested value', <b key="n">{val(c, c.new_value)}</b>] as [string, React.ReactNode]]),
              ['Reason', c.reason || '—'], ['Requested on', fmtDateTime(c.created_at)], ['Status', <StatusBadge key="s" status={c.status} />],
              ...(c.reviewed_at ? [['Reviewed on', fmtDateTime(c.reviewed_at)] as [string, string], ['Review note', c.review_note || '—'] as [string, string]] : []),
            ]} />
            <ApprovalSteps approval={c.approval} />
            {pr && isPending && canReview && <div className="small muted">One decision covers both. Approving applies the check in first, then the day is recalculated as present or half day. Rejecting marks the day absent.</div>}
            {isPending && canReview && (
              <TextField label="Note (optional)" value={note} onChange={setNote} multiline rows={2} maxLength={300} hint="Shown to the employee with the decision." />
            )}
          </div>); })()}
      </Modal>
      <MissedDayDialog open={asking} scopeSelf={scopes.some((x) => x.value === 'self')} canForOthers={can('attendance.correct')} onClose={() => setAsking(false)} onDone={() => { setAsking(false); list.reload(); }} />
    </div>
  );
}

/** Ask for a day with no punches at all. The backend creates a check in and a check out request together. */
function MissedDayDialog({ open, scopeSelf, canForOthers, onClose, onDone }: { open: boolean; scopeSelf: boolean; canForOthers: boolean; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const yesterday = (() => { const d = new Date(); d.setDate(d.getDate() - 1); return apiDate(d); })();
  const [emp, setEmp] = useState(''); const [day, setDay] = useState(yesterday); const [tin, setTin] = useState('09:00'); const [tout, setTout] = useState('18:00'); const [reason, setReason] = useState('');
  const [errs, setErrs] = useState<Record<string, string>>({}); const [busy, setBusy] = useState(false); const [shown, setShown] = useState(false);
  if (open !== shown) { setShown(open); if (open) { setEmp(''); setDay(yesterday); setTin('09:00'); setTout('18:00'); setReason(''); setErrs({}); } }
  const forOther = canForOthers && (!scopeSelf || !!emp);
  async function save() {
    const e: Record<string, string> = {};
    if (canForOthers && !scopeSelf && !emp) e.employee_id = 'Choose the employee.';
    if (!day) e.work_date = 'Choose the day.'; if (!tin) e.check_in = 'Enter the check in time.'; if (!tout) e.check_out = 'Enter the check out time.'; if (!reason.trim()) e.reason = 'Enter a reason.';
    // a check out earlier than the check in means the shift ended after midnight
    const outDay = tin && tout && tout <= tin ? (() => { const d = new Date(day + 'T00:00:00'); d.setDate(d.getDate() + 1); return apiDate(d); })() : day;
    setErrs(e); if (Object.keys(e).length) return;
    setBusy(true);
    const r = await svc.correctionMissedDay({ work_date: day, check_in: `${day}T${tin}:00`, check_out: `${outDay}T${tout}:00`, reason: reason.trim(), employee_id: forOther && emp ? Number(emp) : undefined });
    setBusy(false); toast.result(r);
    if (r.ok) onDone(); else { const f: Record<string, string> = {}; Object.entries(r.errors ?? {}).forEach(([k, v]) => { f[k] = Array.isArray(v) ? String(v[0]) : String(v); }); setErrs(f); }
  }
  return (
    <Modal guard open={open} title="Request a missed day" onClose={onClose} width={520}
      footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn btn-primary" disabled={busy} onClick={save}>{busy ? 'Sending…' : 'Send request'}</button></>}>
      <div className="stack-sm">
        <div className="small muted">For a day with no check in and no check out. For a day with a punch, use a normal correction. A manager reviews the request, then the day is calculated.</div>
        {canForOthers && <EmployeeSelect value={emp} onChange={setEmp} labelText={scopeSelf ? 'For (leave empty for yourself)' : 'Employee'} required={!scopeSelf} error={errs.employee_id} />}
        <DateField label="Day" value={day} onChange={setDay} max={apiDate(new Date())} error={errs.work_date} required />
        <div className="two-col">
          <TimeField label="Check in" value={tin} onChange={setTin} error={errs.check_in} />
          <TimeField label="Check out" value={tout} onChange={setTout} error={errs.check_out} hint={tout && tin && tout <= tin ? 'Counted as the next day.' : undefined} />
        </div>
        <TextField label="Reason" value={reason} onChange={setReason} multiline rows={2} required error={errs.reason} placeholder="e.g. Forgot phone" />
      </div>
    </Modal>
  );
}
