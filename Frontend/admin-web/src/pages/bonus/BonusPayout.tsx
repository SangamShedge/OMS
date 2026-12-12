import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Ban, Check, FileText, Gift, Users, Wallet, X } from 'lucide-react';
import { ApprovalSteps } from '../../components/ApprovalSteps';
import { StatusBadge } from '../../components/Badge';
import { DataTable } from '../../components/DataTable';
import { DetailHero, Glance, GlanceRow, InfoSection } from '../../components/Detail';
import { Async } from '../../components/EmptyState';
import { TextField } from '../../components/Field';
import { Modal } from '../../components/Modal';
import { BackLink, Banner, Card } from '../../components/Page';
import { useToast } from '../../components/Toast';
import { useAuth } from '../../core/auth';
import { fmtDate, fmtDateTime, fmtInr } from '../../core/format';
import { explain } from '../../core/helpers';
import { decodeId, encodeId } from '../../core/idcode';
import { useApi } from '../../core/useApi';
import { PAYOUT_TONE } from '../../models/bonus';
import type { PayoutDetail, PayoutLine } from '../../models/bonus';
import type { ApiResult } from '../../models/common';
import * as svc from '../../services/bonus';
import './bonus.css';

const LINE_STATUS: Record<string, string> = { PENDING: 'Waiting for approval', APPROVED: 'In next payroll', PAID: 'Paid', CANCELLED: 'Cancelled' };

/** One bonus payout: who gets what, approval, and how it is paid (through payroll as a one-time line). */
export default function BonusPayout() {
  const { id: raw } = useParams();
  const id = decodeId(raw);
  const { can } = useAuth();
  const d = useApi(() => (id ? svc.payoutDetail(id) : Promise.resolve({ ok: false, status: 404, message: 'Payout not found.', data: null, errors: {}, raw: {} } as ApiResult<PayoutDetail>)), [id]);
  const [dlg, setDlg] = useState<null | 'approve' | 'reject' | 'cancel'>(null);
  const p = d.data;
  const done = () => { setDlg(null); void d.reload(); };

  return <div className="page stack">
    <BackLink to="/payroll/bonus?tab=payouts">Bonus payouts</BackLink>
    <Async loading={d.loading} error={d.error} hasData={!!p} onRetry={d.retry}>
      {p && <>
        <DetailHero icon={<Gift size={22} />} tone={PAYOUT_TONE[p.status] ?? 'slate'}
          title={p.title}
          subtitle={<>{fmtInr(p.total)} for {p.employees} {p.employees === 1 ? 'person' : 'people'} · due {fmtDate(p.due_on)}</>}
          tags={<><span className="tag-code">{p.number ?? `#${p.id}`}</span><StatusBadge status={p.status} label={p.status_label} /></>}
          actions={<div className="row-actions">
            {p.can_review && can('bonus.approve') && <>
              <button className="btn btn-primary" onClick={() => setDlg('approve')}><Check size={16} /> Approve</button>
              <button className="btn" onClick={() => setDlg('reject')}><X size={16} /> Reject</button>
            </>}
            {p.can_cancel && can('bonus.manage') && <button className="btn btn-ghost danger-text" onClick={() => setDlg('cancel')}><Ban size={16} /> Cancel</button>}
          </div>} />

        <GlanceRow>
          <Glance icon={<Wallet size={18} />} tone="violet" label="Total" value={fmtInr(p.total)} />
          <Glance icon={<Check size={18} />} tone="green" label="Paid so far" value={fmtInr(p.paid)} />
          <Glance icon={<Users size={18} />} tone="blue" label="People" value={p.employees} />
        </GlanceRow>

        {p.status === 'APPROVED' && <Banner kind="info">Approved. Each amount is added as a one-time earning to the employee's next payroll run (or final settlement if they leave), and turns Paid when that payroll is finalised.</Banner>}

        <div className="two-col bn-cols">
          <InfoSection icon={<FileText size={16} />} title="Payout" rows={[
            ['Plan', <Link to={`/payroll/bonus/plans/${encodeId(p.plan.id)}`}>{p.plan.name}</Link>],
            ['Due on', fmtDate(p.due_on)],
            p.financial_year ? ['Financial year', `${p.financial_year}-${String((p.financial_year + 1) % 100).padStart(2, '0')}`] : null,
            ['Created by', <>{p.created_by_name ?? '—'} · {fmtDateTime(p.created_at)}</>],
            p.note ? ['Note', p.note, true] : null,
            p.reviewed_by_name ? ['Reviewed by', <>{p.reviewed_by_name}{p.reviewed_at ? ` · ${fmtDateTime(p.reviewed_at)}` : ''}</>] : null,
            p.review_note ? ['Review note', p.review_note, true] : null,
          ]}>
            {p.approval && <div style={{ marginTop: 14 }}><b className="small">Approval</b><ApprovalSteps approval={p.approval} /></div>}
          </InfoSection>
          <Card><h3>How this gets paid</h3>
            <ol className="small muted bn-steps">
              <li>Someone with bonus approval approves the payout.</li>
              <li>Each amount becomes a one-time earning (taxable) in Payroll, One-time lines.</li>
              <li>The next payroll run picks it up and the line shows Paid.</li>
            </ol>
          </Card>
        </div>

        <Card flush>
          <div className="card-head"><h3>People ({p.lines.length})</h3></div>
          <DataTable<PayoutLine> rows={p.lines} rowKey={(l) => l.id} pageSize={25}
            emptyTitle="No one in this payout"
            columns={[
              { header: 'Employee', render: (l) => <div><b>{l.employee.name}</b><div className="small muted">{l.employee.employee_code}</div></div> },
              { header: 'Amount', render: (l) => <b>{fmtInr(l.amount)}</b> },
              { header: 'Status', render: (l) => <StatusBadge status={l.status} label={LINE_STATUS[l.status] ?? l.status} /> },
              { header: 'Paid', hideOnMobile: true, render: (l) => (l.paid_on ? <>{fmtDate(l.paid_on)}{l.paid_via ? <span className="small muted"> · {l.paid_via === 'FNF' ? 'Final settlement' : 'Payroll'}</span> : null}</> : '—') },
            ]} />
        </Card>

        {dlg && <ReviewDialog kind={dlg} payout={p} onClose={() => setDlg(null)} onDone={done} />}
      </>}
    </Async>
  </div>;
}

function ReviewDialog({ kind, payout, onClose, onDone }: { kind: 'approve' | 'reject' | 'cancel'; payout: PayoutDetail; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [note, setNote] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const needNote = kind !== 'approve';
  const title = kind === 'approve' ? 'Approve this payout' : kind === 'reject' ? 'Reject this payout' : 'Cancel this payout';
  async function go() {
    if (needNote && !note.trim()) { setErr('Add a note.'); return; }
    setBusy(true);
    const r = kind === 'cancel' ? await svc.cancel(payout.id, note.trim()) : await svc.review(payout.id, kind === 'approve', note.trim());
    setBusy(false);
    if (!r.ok) { setErr(explain(r)); return; }
    toast.result(r); onDone();
  }
  return <Modal open title={title} width={480} onClose={() => { if (!busy) onClose(); }}
    footer={<><button className="btn" onClick={onClose} disabled={busy}>Back</button>
      <button className={`btn ${kind === 'approve' ? 'btn-primary' : 'btn-danger'}`} disabled={busy} onClick={() => void go()}>{busy ? 'Saving…' : kind === 'approve' ? `Approve ${fmtInr(payout.total)}` : kind === 'reject' ? 'Reject' : 'Cancel payout'}</button></>}>
    <div className="stack">
      <span className="small muted">{kind === 'approve'
        ? `${fmtInr(payout.total)} for ${payout.employees} ${payout.employees === 1 ? 'person' : 'people'} goes into their next payroll.`
        : kind === 'reject' ? 'Nobody is paid. The balances stay as they are.' : 'The payout is withdrawn. Lines not yet paid are removed from payroll.'}</span>
      <TextField label={needNote ? 'Note' : 'Note (optional)'} required={needNote} multiline rows={2} value={note} onChange={setNote} error={err} />
    </div>
  </Modal>;
}
