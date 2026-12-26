import { useState } from 'react';
import { Check, Eye, Inbox, Search, X } from 'lucide-react';
import { fmtDate } from '../core/format';
import { useLoad } from '../core/useLoad';
import { useToast } from '../components/toast';
import { Badge, Card, Empty, Field, Loading, Modal, PageHead, Spinner, Switch, Pager, usePaged } from '../components/ui';
import * as api from '../services/api';
import { check, rules as R } from '../core/validate';

type AnyObj = Record<string, any>;

export default function Leads() {
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [followUp, setFollowUp] = useState(false);
  const plans = useLoad(api.subPlansList);
  const list = useLoad(() => api.suLeadsList({
    ...(status ? { status } : {}),
    ...(search.trim() ? { search: search.trim() } : {}),
    ...(followUp ? { follow_up_due: true } : {}),
  }), [status, search, followUp]);
  const [openId, setOpenId] = useState<number | null>(null);

  const d = (list.data ?? {}) as AnyObj;
  const rows = Array.isArray(d.leads) ? d.leads : Array.isArray(d.items) ? d.items : Array.isArray(list.data) ? list.data : [];
  const pr = usePaged(rows, 20);
  const planRows = Array.isArray(plans.data) ? plans.data : [];

  return (
    <>
      <PageHead icon={<Inbox />} title="Leads & Demo Requests" sub="Review demo / free trial requests when sign-up mode is set to REQUEST." />
      <Card body={false}>
        <div className="toolbar">
          <div className="input-wrap"><Search /><input className="input" placeholder="Search company / email" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
          <select className="select" style={{ width: 'auto' }} value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All Statuses</option>
            {['NEW', 'CONTACTED', 'DEMO_DONE', 'APPROVED', 'REJECTED'].map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <button className={`chip ${followUp ? 'on' : ''}`} onClick={() => setFollowUp((v) => !v)}>Follow-up Due</button>
        </div>
        {list.loading && !list.data ? <Loading /> : rows.length === 0 ? <Empty icon={<Inbox />} title="No Requests" /> : (
          <><div className="table-wrap"><table className="table">
            <thead><tr><th>Company</th><th>Contact</th><th>Size / City</th><th>Status</th><th>Follow-up</th><th /></tr></thead>
            <tbody>{pr.slice.map((l: AnyObj) => (
              <tr key={l.id}>
                <td><b>{l.company_name}</b><div className="cell-sub">{fmtDate(l.created_at)}</div></td>
                <td className="cell-sub">{l.contact_name}<br />{l.email} · {l.mobile}</td>
                <td className="cell-sub">{l.employee_count ?? '–'} · {l.city || '–'}</td>
                <td><Badge tone={l.status === 'APPROVED' ? 'green' : l.status === 'REJECTED' ? 'red' : l.status === 'NEW' ? 'blue' : 'amber'}>{l.status}</Badge></td>
                <td className="nowrap cell-sub">{l.follow_up_on ? fmtDate(l.follow_up_on) : '–'}</td>
                <td className="act"><button className="btn sm" onClick={() => setOpenId(l.id)}><Eye />Open</button></td>
              </tr>
            ))}</tbody>
          </table></div>
          <Pager {...pr} noun="leads" /></>
        )}
      </Card>
      <LeadModal leadId={openId} plans={planRows} onClose={() => setOpenId(null)} onChanged={() => list.reload()} />
    </>
  );
}

function LeadModal({ leadId, plans, onClose, onChanged }: { leadId: number | null; plans: { id: number; name: string }[]; onClose: () => void; onChanged: () => void }) {
  const toast = useToast();
  const detail = useLoad(() => (leadId ? api.suLeadDetail(leadId) : Promise.resolve({ ok: true, status: 200, message: '', data: null as AnyObj | null, errors: {}, raw: {} })), [leadId]);
  const [planId, setPlanId] = useState('');
  const [trialDays, setTrialDays] = useState('7');
  const [periodEnd, setPeriodEnd] = useState('');
  const [status, setStatus] = useState('');
  const [followUp, setFollowUp] = useState('');
  const [note, setNote] = useState('');
  const [rejectReason, setRejectReason] = useState('');
  const [sendEmail, setSendEmail] = useState(true);
  const [busy, setBusy] = useState(false);

  const l = detail.data as AnyObj | null;
  const run = async (fn: () => Promise<{ ok: boolean; message: string }>, close = false) => {
    setBusy(true);
    const r = await fn();
    setBusy(false);
    toast(r.ok, r.message || (r.ok ? 'Updated.' : 'Failed.'));
    if (r.ok) { onChanged(); if (close) onClose(); else detail.reload(); }
  };

  return (
    <Modal open={!!leadId} onClose={onClose} wide title={l?.company_name || 'Lead Detail'} icon={<Inbox />}
      footer={<button className="btn" onClick={onClose}>Close</button>}>
      {detail.loading && !l ? <Loading /> : l && leadId && (
        <div className="stack" style={{ gap: 14 }}>
          <dl className="dl">
            <div><dt>Contact</dt><dd>{l.contact_name}</dd></div>
            <div><dt>Email / Mobile</dt><dd>{l.email} · {l.mobile}</dd></div>
            <div><dt>Employees / City</dt><dd>{l.employee_count ?? '–'} · {l.city || '–'}</dd></div>
            <div><dt>Status</dt><dd><Badge tone="blue">{l.status}</Badge></dd></div>
            {l.message && <div className="full"><dt>Message</dt><dd>{l.message}</dd></div>}
          </dl>

          <Card title="Update Status & Note">
            <div className="form-grid">
              <Field label="Status"><select className="select" value={status} onChange={(e) => setStatus(e.target.value)}><option value="">Keep current</option><option value="NEW">NEW</option><option value="CONTACTED">CONTACTED</option><option value="DEMO_DONE">DEMO_DONE</option></select></Field>
              <Field label="Follow-up Date"><input className="input" type="date" value={followUp} onChange={(e) => setFollowUp(e.target.value)} /></Field>
              <div className="full"><Field label="Note"><input className="input" value={note} onChange={(e) => setNote(e.target.value)} /></Field></div>
            </div>
            <div style={{ marginTop: 10 }}><button className="btn" disabled={busy} onClick={() => void run(() => api.suLeadUpdate({ lead_id: leadId, ...(status ? { status } : {}), ...(followUp ? { follow_up_on: followUp } : {}), ...(note.trim() ? { note: note.trim() } : {}) }))}>Save Update</button></div>
          </Card>

          <Card title="Approve & Create Company" icon={<Check />}>
            <div className="form-grid">
              <Field label="Plan" required><select className="select" value={planId} onChange={(e) => setPlanId(e.target.value)}><option value="">Choose plan…</option>{plans.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>
              <Field label="Trial Days" hint="0 = UNPAID until first payment" error={check(trialDays, R.num(0, 365, true)) || undefined}><input className="input" type="number" min={0} max={365} value={trialDays} onChange={(e) => setTrialDays(e.target.value)} /></Field>
              <Field label="Paid Until (optional)"><input className="input" type="date" value={periodEnd} onChange={(e) => setPeriodEnd(e.target.value)} /></Field>
            </div>
            <div style={{ marginTop: 10 }}><button className="btn primary" disabled={busy || !planId || !!check(trialDays, R.num(0, 365, true))} onClick={() => void run(() => api.suLeadApprove({ lead_id: leadId, plan_id: Number(planId), trial_days: Number(trialDays) || 0, ...(periodEnd ? { period_end: periodEnd } : {}) }), true)}>{busy && <Spinner />}Approve &amp; Create</button></div>
          </Card>

          <Card title="Reject" icon={<X />}>
            <div className="stack" style={{ gap: 10 }}>
              <Field label="Reason" required><input className="input" value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} /></Field>
              <Switch checked={sendEmail} onChange={setSendEmail} label="Send rejection email" />
              <div><button className="btn danger" disabled={busy || !rejectReason.trim()} onClick={() => void run(() => api.suLeadReject({ lead_id: leadId, reason: rejectReason.trim(), send_email: sendEmail }), true)}>Reject Request</button></div>
            </div>
          </Card>
        </div>
      )}
    </Modal>
  );
}
