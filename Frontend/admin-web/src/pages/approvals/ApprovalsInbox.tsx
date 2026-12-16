import { useState } from 'react';
import { useCanOpen } from '../../core/canOpen';
import { useNavigate } from 'react-router-dom';
import { Check, ExternalLink, Eye, X } from 'lucide-react';
import { ApprovalSteps } from '../../components/ApprovalSteps';
import { DataTable } from '../../components/DataTable';
import { Async } from '../../components/EmptyState';
import { TextField } from '../../components/Field';
import { FilterBar, FilterSelect } from '../../components/FilterBar';
import { Modal } from '../../components/Modal';
import { Banner, Card, KeyValues, PageHeader } from '../../components/Page';
import { useToast } from '../../components/Toast';
import { fmtDateTime } from '../../core/format';
import { explain } from '../../core/helpers';
import { encodeId } from '../../core/idcode';
import { useApi } from '../../core/useApi';
import type { ApprovalModule, InboxRow } from '../../models/approvals';
import { Guide } from '../../components/Guide';
import { APPROVAL_HELP } from '../../config/approvalHelp';
import * as svc from '../../services/approvals';
import { refreshInboxCount } from './inboxCount';

export const MODULE_LABELS: Record<ApprovalModule, string> = {
  LEAVE: 'Leave', REIMBURSEMENT: 'Reimbursement', ATTENDANCE_REQUEST: 'Attendance request', SHIFT_SWAP: 'Shift swap',
  WORKLOG: 'Work entry', PAYROLL_FINALIZE: 'Payroll finalisation', PAYOUT: 'Payout', GATEPASS: 'Gate pass',
  COMP_OFF: 'Comp-off credit', OPTIONAL_HOLIDAY: 'Optional holiday', EXIT: 'Resignation / exit',
  LOAN: 'Loan / salary advance', BONUS: 'Bonus payout', PROFILE_CHANGE: 'Profile correction',
};

/** The screen where each module's own review happens (the inbox opens it). */
export function moduleScreen(row: Pick<InboxRow, 'module' | 'object_key'>): string {
  switch (row.module) {
    case 'LEAVE': return '/leave/applications';
    case 'REIMBURSEMENT': return '/expenses/reimbursements';
    case 'ATTENDANCE_REQUEST': return '/attendance/corrections';
    case 'SHIFT_SWAP': return '/attendance/shift-swaps';
    case 'WORKLOG': return '/worklog';
    case 'GATEPASS': return '/gatepass';
    case 'COMP_OFF': return '/leave/comp-off';
    case 'OPTIONAL_HOLIDAY': return '/leave/optional-holidays';
    case 'PAYROLL_FINALIZE': { const n = Number(row.object_key); return Number.isFinite(n) ? `/payroll/runs/${encodeId(n)}` : '/payroll/runs'; }
    case 'PAYOUT': return '/payouts/history';
    case 'PROFILE_CHANGE': return '/employees/change-requests';
    case 'EXIT': { const n = Number(row.object_key); return Number.isFinite(n) ? `/exits/${encodeId(n)}` : '/exits'; }
    case 'LOAN': { const n = Number(row.object_key); return Number.isFinite(n) ? `/payroll/loans/${encodeId(n)}` : '/payroll/loans'; }
    case 'BONUS': { const n = Number(row.object_key); return Number.isFinite(n) ? `/payroll/bonus/payouts/${encodeId(n)}` : '/payroll/bonus'; }
  }
}

/** Approvals inbox (batch 28-29): requests waiting for MY final / checker decision. */
export default function ApprovalsInbox() {
  const nav = useNavigate(); const canOpen = useCanOpen();
  const [module, setModule] = useState('');
  const [open, setOpen] = useState<InboxRow | null>(null);
  const [act, setAct] = useState<{ row: InboxRow; approve: boolean } | null>(null);
  const list = useApi(() => svc.approvalInbox((module || undefined) as ApprovalModule | undefined), [module]);
  return <div className="page stack">
    <PageHeader title="Approvals inbox" subtitle="Requests waiting for your final approval or your check as the second person. First-step approvals stay on each module's own page." />
    <Guide title="How approvals work">
      <dl className="glossary">
        <dt>Two approvers</dt><dd>{APPROVAL_HELP.levels}</dd>
        <dt>Maker-checker</dt><dd>{APPROVAL_HELP.makerChecker}</dd>
        <dt>Why a request is here</dt><dd>You see a request here when it is waiting for you as the final approver or as the checker. Requests at the first step are approved on their own page (Leave, Reimbursements and so on).</dd>
      </dl>
    </Guide>
    <Card><FilterBar>
      <FilterSelect value={module} onChange={setModule} placeholder="All modules"
        options={Object.entries(MODULE_LABELS).map(([value, label]) => ({ value, label }))} />
    </FilterBar></Card>
    <Card flush>
      <Async loading={list.loading} error={list.error} hasData={!!list.data} onRetry={list.retry}>
        <DataTable rows={list.data ?? []} rowKey={(r) => r.request_id} onRowClick={setOpen} emptyTitle="Nothing is waiting for you"
          columns={[
            { header: 'Request type', render: (r) => <b>{r.module_label || MODULE_LABELS[r.module]}</b> },
            { header: 'Request', render: (r) => <div>{r.summary}<div className="small muted">{r.employee ? `${r.employee.name}${r.employee.employee_code ? ` (${r.employee.employee_code})` : ''}` : ''}</div></div> },
            { header: 'Asked by', hideOnMobile: true, render: (r) => r.requested_by_name ?? '—' },
            { header: 'Waiting since', hideOnMobile: true, render: (r) => fmtDateTime(r.created_at) },
            { header: 'Steps', render: (r) => <ApprovalSteps approval={r.approval} compact /> },
          ]}
          actions={[
            { label: 'Details', icon: <Eye size={16} />, onClick: setOpen },
            { label: 'Approve', icon: <Check size={16} />, inline: true, hidden: (r) => !r.maker_checker || !r.can_act, onClick: (row) => setAct({ row, approve: true }) },
            { label: 'Reject', icon: <X size={16} />, hidden: (r) => !r.maker_checker || !r.can_act, onClick: (row) => setAct({ row, approve: false }) },
            { label: 'Open to review', icon: <ExternalLink size={16} />, inline: true, hidden: (r) => r.maker_checker || !canOpen(moduleScreen(r)), onClick: (r) => nav(moduleScreen(r)) },
          ]} />
      </Async>
    </Card>
    {open && <DetailDialog row={open} onClose={() => setOpen(null)} onOpenModule={canOpen(moduleScreen(open)) ? () => nav(moduleScreen(open)) : undefined}
      onDecide={(approve) => { setAct({ row: open, approve }); setOpen(null); }} />}
    {act && <DecideDialog {...act} onClose={() => setAct(null)} onDone={() => { setAct(null); void list.reload(); void refreshInboxCount(); }} />}
  </div>;
}

function DetailDialog({ row, onClose, onOpenModule, onDecide }: { row: InboxRow; onClose: () => void; onOpenModule?: () => void; onDecide: (approve: boolean) => void }) {
  const d = useApi(() => svc.approvalDetail(row.request_id), [row.request_id]);
  const x = d.data;
  return <Modal open title={`${row.module_label || MODULE_LABELS[row.module]} approval`} onClose={onClose} width={620}
    footer={<>
      <button className="btn" onClick={onClose}>Close</button>
      {row.maker_checker && row.can_act ? <>
        <button className="btn btn-danger" onClick={() => onDecide(false)}>Reject</button>
        <button className="btn btn-primary" onClick={() => onDecide(true)}>Approve</button>
      </> : !row.maker_checker && (onOpenModule ? <button className="btn btn-primary" onClick={onOpenModule}>Open to review</button> : <span className="small muted">This request is reviewed on its own screen, which your role cannot open. Ask an admin to give your role the matching “view team” or “view all” permission.</span>)}
    </>}>
    <div className="stack">
      <KeyValues rows={[
        ['Request', row.summary],
        ...(row.employee ? [['Employee', row.employee.name] as [string, string]] : []),
        ['Asked by', row.requested_by_name ?? '—'],
        ['Asked on', fmtDateTime(row.created_at)],
      ]} />
      <ApprovalSteps approval={x?.approval ?? row.approval} />
      {d.error && <Banner kind="error">{d.error}</Banner>}
      {!!x?.actions?.length && <div><h3 className="small muted">History</h3><ul className="stack-sm" style={{ paddingLeft: 18, margin: 0 }}>
        {x.actions.map((a, i) => <li key={i} className="small"><b>{a.action.toLowerCase()}</b> (step {a.stage}) · {a.by_name ?? '—'} · {fmtDateTime(a.at)}{a.note ? ` · “${a.note}”` : ''}</li>)}
      </ul></div>}
      {!row.maker_checker && <Banner kind="info">This request is approved on its own page, where you can see the full record.</Banner>}
    </div>
  </Modal>;
}

function DecideDialog({ row, approve, onClose, onDone }: { row: InboxRow; approve: boolean; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function submit() {
    if (busy || (!approve && !note.trim())) return;
    setBusy(true); setError('');
    const r = await svc.approvalReview(row.request_id, approve, note.trim());
    setBusy(false);
    if (!r.ok) { setError(explain(r)); return; }
    toast.result(r);
    onDone();
  }
  return <Modal open title={`${approve ? 'Approve' : 'Reject'}: ${row.module_label || MODULE_LABELS[row.module]}`} onClose={() => { if (!busy) onClose(); }}
    footer={<><button className="btn" onClick={onClose} disabled={busy}>Cancel</button>
      <button className={`btn ${approve ? 'btn-primary' : 'btn-danger'}`} disabled={busy || (!approve && !note.trim())} onClick={() => void submit()}>{busy ? 'Saving…' : approve ? 'Approve' : 'Reject'}</button></>}>
    <div className="stack">
      <div><b>{row.summary}</b><div className="small muted">Asked by {row.requested_by_name ?? '—'}</div></div>
      {row.module === 'PAYOUT' && approve && <Banner kind="warn">Approving sends the money through the payout provider.</Banner>}
      <TextField label={approve ? 'Note (optional)' : 'Reason for rejecting'} required={!approve} multiline value={note} onChange={setNote} disabled={busy} />
      {error && <Banner kind="error">{error}</Banner>}
    </div>
  </Modal>;
}
