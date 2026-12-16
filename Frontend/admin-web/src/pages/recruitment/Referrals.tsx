import { useEffect, useState } from 'react';
import { Check, X } from 'lucide-react';
import { StatusBadge } from '../../components/Badge';
import { DataTable } from '../../components/DataTable';
import { Async } from '../../components/EmptyState';
import { FilterBar, FilterSelect } from '../../components/FilterBar';
import { TextField, Toggle } from '../../components/Field';
import { Modal } from '../../components/Modal';
import { Banner, Card, PageHeader } from '../../components/Page';
import { ServerPager } from '../../components/ServerPager';
import { InfoTip } from '../../components/InfoTip';
import { useToast } from '../../components/Toast';
import { useAuth } from '../../core/auth';
import { useApi } from '../../core/useApi';
import { fmtDate, fmtInr } from '../../core/format';
import { fieldErrors } from '../../core/helpers';
import type { FieldErrors } from '../../models/common';
import type { Reward } from '../../models/recruitment';
import * as svc from '../../services/recruitment';

const TONE: Record<string, string> = { WAITING: 'PENDING', DUE: 'INFO', APPROVED: 'APPROVED', PAID: 'PAID', REJECTED: 'REJECTED', CANCELLED: 'REJECTED' };

/** Referral rewards: a reward becomes due some days after the referred person joins; HR approves it into payroll. */
export default function Referrals() {
  const { can, profile } = useAuth();
  const [status, setStatus] = useState(''); const [page, setPage] = useState(1);
  const [rev, setRev] = useState<Reward | null>(null);
  const q = useApi(() => svc.referralList({ status: status || undefined, page }), [status, page]);
  return (
    <div className="recruit-page">
      <PageHeader title="Referral rewards" subtitle="Employees who refer someone who joins and stays can earn a reward." />
      <Programme canEdit={can('settings.manage')} />
      <Card flush>
        <FilterBar><FilterSelect value={status} onChange={(v) => { setStatus(v); setPage(1); }} placeholder="Any status" options={[{ value: 'DUE', label: 'Ready to review' }, { value: 'WAITING', label: 'Waiting' }, { value: 'APPROVED', label: 'Approved' }, { value: 'PAID', label: 'Paid' }, { value: 'REJECTED', label: 'Rejected' }, { value: 'CANCELLED', label: 'Cancelled' }]} /></FilterBar>
        <Async loading={q.loading} error={q.error} hasData={!!q.data} onRetry={q.retry}>
          <DataTable rows={q.data?.items ?? []} rowKey={(r) => r.id} emptyTitle="No referral rewards yet" emptyHint="A reward appears when a referred applicant joins as an employee."
            columns={[
              { header: 'Referred by', render: (r) => <><b>{r.referrer?.name ?? '—'}</b><div className="small muted">{r.referrer?.employee_code}</div></> },
              { header: 'Joined', render: (r) => <>{r.applicant.name}<div className="small muted">{r.applicant.applicant_code}</div></>, hideOnMobile: true },
              { header: 'Amount', render: (r) => fmtInr(r.amount) },
              { header: 'Due on', render: (r) => fmtDate(r.eligible_on), hideOnMobile: true },
              { header: 'Status', render: (r) => <StatusBadge status={TONE[r.status] ?? r.status} label={r.status_label} /> },
            ]}
            actions={can('applicant.update') ? [{ label: 'Review', icon: <Check size={16} />, inline: true, hidden: (r) => r.status !== 'DUE' || r.referrer?.id === profile?.employee?.id, onClick: setRev }] : []} />
          <ServerPager pagination={q.data?.pagination} page={page} onPage={setPage} noun="rewards" />
        </Async>
      </Card>
      <ReviewDialog r={rev} onClose={() => setRev(null)} onDone={q.reload} />
    </div>
  );
}

function Programme({ canEdit }: { canEdit: boolean }) {
  const toast = useToast();
  const q = useApi(() => svc.referralSettings(), []);
  const [on, setOn] = useState(false); const [amt, setAmt] = useState('0'); const [days, setDays] = useState('90');
  const [errs, setErrs] = useState<FieldErrors>({}); const [busy, setBusy] = useState(false);
  useEffect(() => { if (q.data) { setOn(q.data.enabled); setAmt(String(Number(q.data.reward_amount))); setDays(String(q.data.eligible_after_days)); } }, [q.data]);
  const dirty = !!q.data && (on !== q.data.enabled || Number(amt) !== Number(q.data.reward_amount) || Number(days) !== q.data.eligible_after_days);
  async function save() {
    setBusy(true); const r = await svc.referralSettingsSave({ enabled: on, reward_amount: Number(amt || 0).toFixed(2), eligible_after_days: Number(days || 0) }); setBusy(false); toast.result(r);
    if (r.ok) { setErrs({}); q.reload(); } else setErrs(fieldErrors(r));
  }
  return (
    <Card>
      <h3>Referral programme <InfoTip>When someone referred by an employee joins, a reward is created. It is due after the number of days below if both are still employed. HR approves it and it is paid as a one-time line with the next salary.</InfoTip></h3>
      <div className="stack-sm">
        <Toggle label="Referral rewards are on" checked={on} onChange={setOn} disabled={!canEdit} />
        <div className="form-3">
          <TextField label="Reward amount (₹)" kind="decimal" value={amt} onChange={setAmt} error={errs.reward_amount} disabled={!canEdit || !on} />
          <TextField label="Pay after (days from joining)" kind="digits" maxLength={3} value={days} onChange={setDays} error={errs.eligible_after_days} disabled={!canEdit || !on} hint="0 to 730. Default 90." />
        </div>
        {canEdit ? dirty && <div><button className="btn btn-primary" disabled={busy} onClick={() => void save()}>Save programme</button></div> : <div className="small muted">Only people who can change settings can edit this.</div>}
      </div>
    </Card>
  );
}

function ReviewDialog({ r, onClose, onDone }: { r: Reward | null; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [amt, setAmt] = useState(''); const [note, setNote] = useState(''); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  useEffect(() => { if (r) { setAmt(String(Number(r.amount))); setNote(''); setErr(''); } }, [r]);
  if (!r) return null;
  async function go(approve: boolean) {
    if (!approve && !note.trim()) { setErr('Write a short reason.'); return; }
    if (approve && !(Number(amt) >= 0)) { setErr('Enter the amount.'); return; }
    setBusy(true); const res = await svc.referralReview(r!.id, approve, approve ? Number(amt).toFixed(2) : undefined, note.trim()); setBusy(false); toast.result(res);
    if (res.ok) { onDone(); onClose(); } else setErr(fieldErrors(res).amount ?? res.message);
  }
  return (
    <Modal open title="Review referral reward" onClose={onClose} width={480} footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn btn-danger" disabled={busy} onClick={() => void go(false)}><X size={15} /> Reject</button><button className="btn btn-primary" disabled={busy} onClick={() => void go(true)}><Check size={15} /> Approve</button></>}>
      <div className="stack-sm">
        <div><b>{r.referrer?.name}</b> referred <b>{r.applicant.name}</b>, who joined and is still employed.</div>
        <TextField label="Amount (₹)" kind="decimal" value={amt} onChange={setAmt} hint="You can change the amount before approving." />
        <TextField label="Note (needed to reject)" multiline rows={2} value={note} onChange={setNote} />
        <Banner>Approving adds a one-time “Referral reward” earning to the referrer’s next payroll.</Banner>
        {err && <div className="err" role="alert">{err}</div>}
      </div>
    </Modal>
  );
}
