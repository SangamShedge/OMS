import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Banner } from '../../components/Page';
import { Modal } from '../../components/Modal';
import { useToast } from '../../components/Toast';
import { useAuth } from '../../core/auth';
import { fmtDate } from '../../core/format';
import { legalAccept, publicLegal } from '../../services/subscriptions';

/** Batch 54–57: payment-due, UNPAID, trial, past-due, read-only banner + legal acceptance modal. */
export function PlanBanner() {
  const { profile, refresh } = useAuth();
  const toast = useToast();
  const pa = profile?.plan_access;
  const [legalOpen, setLegalOpen] = useState(false);
  const [legalDocs, setLegalDocs] = useState<Record<string, unknown> | null>(null);
  const [busy, setBusy] = useState(false);

  if (!pa || !pa.has_plan) return null;

  const legalPending = Array.isArray(pa.legal_to_accept) ? pa.legal_to_accept : [];
  const kinds = legalPending.map((x) => (typeof x === 'string' ? x : x.kind)).filter(Boolean);

  async function openLegal() {
    setLegalOpen(true);
    const r = await publicLegal();
    if (r.ok && r.data) setLegalDocs(r.data);
  }

  async function acceptLegal() {
    setBusy(true);
    const r = await legalAccept(kinds.length ? kinds : undefined);
    setBusy(false);
    toast.result(r);
    if (r.ok) { setLegalOpen(false); void refresh(); }
  }

  return (
    <>
      {profile?.is_org_owner && kinds.length > 0 && (
        <div style={{ padding: '8px 20px 0' }}>
          <Banner kind="info">
            We updated our Terms / Privacy Policy ({kinds.join(', ')}).{' '}
            <button className="btn btn-sm btn-primary" style={{ marginLeft: 8 }} onClick={() => void openLegal()}>Review &amp; accept</button>
          </Banner>
        </div>
      )}
      {pa.status === 'UNPAID' && (
        <div style={{ padding: '8px 20px 0' }}>
          <Banner kind="warn">
            Your plan starts after the first payment. Everything else is read-only. <Link to="/settings/plan">Pay now</Link>
          </Banner>
        </div>
      )}
      {pa.status !== 'UNPAID' && pa.payment_due && (
        <div style={{ padding: '8px 20px 0' }}>
          <Banner kind="warn">
            Payment due: <b>₹{pa.payment_due.total}</b>
            {pa.payment_due.due_on ? ` (due ${fmtDate(pa.payment_due.due_on)})` : ''}
            {pa.payment_due.overdue_days && pa.payment_due.overdue_days > 0 ? ` · ${pa.payment_due.overdue_days} day(s) overdue` : ''}.{' '}
            <Link to="/settings/plan">Pay now</Link>
          </Banner>
        </div>
      )}
      {pa.status !== 'UNPAID' && pa.read_only && (
        <div style={{ padding: '8px 20px 0' }}>
          <Banner kind="error">Company is read-only. <Link to="/settings/plan">View Plan &amp; billing</Link></Banner>
        </div>
      )}
      {pa.status === 'PAST_DUE' && (
        <div style={{ padding: '8px 20px 0' }}>
          <Banner kind="warn">Renewal date passed{pa.grace_ends_on ? ` — read-only on ${fmtDate(pa.grace_ends_on)}` : ''}. <Link to="/settings/plan">Plan &amp; billing</Link></Banner>
        </div>
      )}
      {pa.status === 'TRIAL' && pa.trial_days_left != null && (
        <div style={{ padding: '8px 20px 0' }}>
          <Banner kind="info">Trial: {pa.trial_days_left} day(s) left. <Link to="/settings/plan">Choose a plan</Link></Banner>
        </div>
      )}
      <Modal open={legalOpen} title="Updated Terms & Privacy Policy" onClose={() => setLegalOpen(false)} width={640}
        footer={<><button className="btn" onClick={() => setLegalOpen(false)}>Close</button><button className="btn btn-primary" disabled={busy} onClick={() => void acceptLegal()}>{busy ? 'Accepting…' : 'Accept'}</button></>}>
        <div className="stack-sm">
          {legalDocs ? (
            Object.entries(legalDocs).map(([k, v]) => {
              const doc = v as { title?: string; version?: string; url?: string; content?: string } | null;
              if (!doc || typeof doc !== 'object') return null;
              return (
                <div key={k} className="edit-box">
                  <b>{doc.title || k}{doc.version ? ` (v${doc.version})` : ''}</b>
                  {doc.url && <div style={{ marginTop: 4 }}><a href={doc.url} target="_blank" rel="noreferrer">{doc.url}</a></div>}
                  {doc.content && <pre style={{ whiteSpace: 'pre-wrap', maxHeight: 200, overflowY: 'auto', marginTop: 6, fontSize: 12 }}>{doc.content}</pre>}
                </div>
              );
            })
          ) : (
            <div className="muted small">Loading documents…</div>
          )}
        </div>
      </Modal>
    </>
  );
}
