import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, CircleAlert, Inbox, X } from 'lucide-react';
import { fmtDate, fmtDateTime } from '../core/format';
import { useLoad } from '../core/useLoad';
import { useToast } from '../components/toast';
import { Badge, Card, Empty, Field, Loading, Modal, PageHead, Pager, Spinner, usePaged } from '../components/ui';
import { REQUEST_STATUS, requestStatusOf } from '../config/labels';
import * as api from '../services/api';
import type { StatusRequest } from '../services/models';
import { DocLink, OrgStatusBadge } from './OrgStatus';

const TYPES = [{ id: '', label: 'All Types' }, { id: 'DEACTIVATE', label: 'Deactivate' }, { id: 'CLOSE', label: 'Close' }, { id: 'REACTIVATE', label: 'Reactivate' }];

/** Batch 50: owners ask to deactivate, close or reactivate their company; the super admin approves or rejects. */
export default function CompanyRequests() {
  const [status, setStatus] = useState('PENDING');
  const [type, setType] = useState('');
  const list = useLoad(() => api.statusRequests({ status, request_type: type }), [status, type]);
  const [review, setReview] = useState<{ r: StatusRequest; approve: boolean } | null>(null);
  const rows = list.data ?? [];
  const paged = usePaged(rows, 20);
  return (
    <>
      <PageHead icon={<Inbox />} title="Company Requests" sub="Owners’ requests to deactivate, close or reactivate their company" />
      <Card body={false}>
        <div className="toolbar">
          <div className="chips">
            {[...REQUEST_STATUS, { id: '', label: 'All', tone: 'grey' as const }].map((s) => (
              <button key={s.id || 'all'} className={`chip ${status === s.id ? 'on' : ''}`} onClick={() => setStatus(s.id)}>{s.label}</button>
            ))}
          </div>
          <select className="select" style={{ maxWidth: 180 }} value={type} onChange={(e) => setType(e.target.value)}>
            {TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
          </select>
        </div>
        {list.loading && !list.data ? <Loading /> : list.error ? <div className="card-body"><div className="alert bad">{list.error}</div></div> : rows.length === 0 ? (
          <Empty icon={<Inbox />} title={status === 'PENDING' ? 'Nothing To Review' : 'No Requests'} text={status === 'PENDING' ? 'New requests from company owners appear here.' : undefined} />
        ) : (
          <>
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>Company</th><th>Request</th><th>Reason</th><th>Requested</th><th>Status</th><th /></tr></thead>
                <tbody>
                  {paged.slice.map((r) => (
                    <tr key={r.id}>
                      <td>
                        {r.organization ? <Link to={`/organizations/${r.organization.id}`} className="cell-main">{r.organization.name}</Link> : '–'}
                        <div className="cell-sub">{r.organization?.owner_name || '–'}{r.organization?.owner_email ? ` · ${r.organization.owner_email}` : ''}</div>
                        {r.organization && <div className="mt-s"><OrgStatusBadge status={r.organization.status} /></div>}
                      </td>
                      <td className="nowrap"><b>{r.request_type_label}</b><div className="cell-sub">{r.effective_date ? `From ${fmtDate(r.effective_date)}` : 'When approved'}</div></td>
                      <td style={{ maxWidth: 340, minWidth: 220 }}><div style={{ whiteSpace: 'pre-wrap' }}>{r.reason}</div><DocLink url={r.document} />{r.review_note && <div className="cell-sub mt-s">Note: {r.review_note}</div>}</td>
                      <td className="nowrap">{fmtDateTime(r.created_at)}<div className="cell-sub">{r.requested_by_name || '–'}</div></td>
                      <td className="nowrap"><Badge tone={requestStatusOf(r.status).tone}>{requestStatusOf(r.status).label}</Badge>{r.reviewed_by_name && <div className="cell-sub">{r.reviewed_by_name} · {fmtDate(r.reviewed_at)}</div>}{r.status === 'APPROVED' && !r.applied_at && <div className="cell-sub">Applies on {fmtDate(r.effective_date)}</div>}</td>
                      <td className="act nowrap">
                        {r.status === 'PENDING' && <div className="row gap-s">
                          <button className="btn sm" onClick={() => setReview({ r, approve: false })}><X />Reject</button>
                          <button className="btn sm primary" onClick={() => setReview({ r, approve: true })}><Check />Approve</button>
                        </div>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pager {...paged} />
          </>
        )}
      </Card>
      <ReviewModal target={review} onClose={() => setReview(null)} onDone={() => { list.reload(); window.dispatchEvent(new Event('sa:requests')); }} />
    </>
  );
}

function ReviewModal({ target, onClose, onDone }: { target: { r: StatusRequest; approve: boolean } | null; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  useEffect(() => { setNote(''); setErr(''); }, [target]);
  if (!target) return null;
  const { r, approve } = target;
  const go = async () => {
    if (!approve && note.trim().length < 3) { setErr('Tell the owner why it is rejected.'); return; }
    setBusy(true); setErr('');
    const res = await api.statusReview(r.id, approve, note.trim() || undefined);
    setBusy(false);
    if (!res.ok) { setErr(res.errors.review_note?.[0] || res.message); return; }
    toast(true, res.message || (approve ? 'Approved.' : 'Rejected.'));
    onDone(); onClose();
  };
  const applyNow = approve && (!r.effective_date || r.effective_date <= new Date().toISOString().slice(0, 10));
  return (
    <Modal open onClose={onClose} title={`${approve ? 'Approve' : 'Reject'} ${r.request_type_label} Request`} icon={approve ? <Check /> : <X />} tone={approve ? (r.request_type === 'REACTIVATE' ? 'green' : 'amber') : 'red'}
      footer={<><button className="btn" onClick={onClose}>Cancel</button><button className={`btn ${approve ? 'primary' : 'danger'}`} disabled={busy} onClick={go}>{busy && <Spinner />}{approve ? 'Approve' : 'Reject'}</button></>}>
      <div className="stack" style={{ gap: 14 }}>
        <div><b>{r.organization?.name}</b><div className="cell-sub">{r.reason}</div></div>
        {approve && <div className={`alert ${r.request_type === 'REACTIVATE' ? 'ok' : 'warn'}`}><CircleAlert />
          {r.request_type === 'REACTIVATE' ? 'Everyone with a login can sign in again.' : applyNow ? 'It applies now: nobody except the owner can sign in.' : `It applies on ${fmtDate(r.effective_date)}; until then the company keeps working.`}
        </div>}
        <Field label={approve ? 'Note (optional)' : 'Reason for rejecting'} required={!approve} error={err} hint="The owner sees this.">
          <textarea className={`textarea ${err ? 'err' : ''}`} rows={3} maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} autoFocus />
        </Field>
      </div>
    </Modal>
  );
}
