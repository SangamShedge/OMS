import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Banner } from '../../components/Page';
import { Modal } from '../../components/Modal';
import { useToast } from '../../components/Toast';
import { useAuth } from '../../core/auth';
import { fmtDate } from '../../core/format';
import { legalAccept, legalMy } from '../../services/subscriptions';
import type { LegalRow } from '../../services/subscriptions';

/** Batch 54–57: payment-due, UNPAID, trial, past-due, read-only banner + legal acceptance modal. */
export function PlanBanner() {
  const { profile, refresh } = useAuth();
  const toast = useToast();
  const pa = profile?.plan_access;
  const [legalOpen, setLegalOpen] = useState(false);
  const [legal, setLegal] = useState<{ to_accept: LegalRow[]; blocking: boolean } | null>(null);
  const [busy, setBusy] = useState(false);

  // batch 62: everyone who must accept (owner, admins or all, per document) gets the banner; blocking opens the screen
  const loadLegal = useCallback(async (openIfBlocking: boolean) => {
    const r = await legalMy();
    if (!r.ok || !r.data) return;
    setLegal(r.data);
    if (r.data.blocking && openIfBlocking && r.data.to_accept.length) setLegalOpen(true);
  }, []);
  useEffect(() => { if (profile) void loadLegal(true); }, [profile?.id, loadLegal]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const h = () => { void loadLegal(true); };
    window.addEventListener('oms:legal-required', h);
    return () => window.removeEventListener('oms:legal-required', h);
  }, [loadLegal]);

  const rows = legal?.to_accept ?? [];
  const fallback = Array.isArray(pa?.legal_to_accept) ? pa!.legal_to_accept : [];
  const kinds = rows.length ? rows.map((x) => x.kind) : fallback.map((x) => (typeof x === 'string' ? x : x.kind)).filter(Boolean);
  const blocking = !!legal?.blocking && rows.length > 0;

  async function acceptLegal() {
    setBusy(true);
    const r = await legalAccept(kinds.length ? kinds : undefined);
    setBusy(false);
    toast.result(r);
    if (r.ok) { setLegalOpen(false); setLegal(null); void refresh(); }
  }

  const legalModal = (
    <Modal open={legalOpen && kinds.length > 0} title="Updated terms" onClose={() => { if (!blocking) setLegalOpen(false); }} width={680}
      footer={<>{!blocking && <button className="btn" onClick={() => setLegalOpen(false)}>Later</button>}<button className="btn btn-primary" disabled={busy} onClick={() => void acceptLegal()}>{busy ? 'Saving…' : 'I agree'}</button></>}>
      <div className="stack-sm">
        {blocking && <Banner kind="warn">Please review and accept these documents to keep using My Office HRMS.</Banner>}
        {rows.length ? rows.map((doc) => (
          <div key={doc.kind} className="edit-box">
            <b>{doc.title || doc.kind_label || doc.kind}{doc.version ? ` (v${doc.version})` : ''}</b>
            {doc.change_summary && <div className="small" style={{ marginTop: 4 }}><b>What changed:</b> {doc.change_summary}</div>}
            {doc.url && <div style={{ marginTop: 4 }}><a href={doc.url} target="_blank" rel="noreferrer">Read the full document</a></div>}
            {doc.content && <pre style={{ whiteSpace: 'pre-wrap', maxHeight: 220, overflowY: 'auto', marginTop: 6, fontSize: 12 }}>{doc.content}</pre>}
          </div>
        )) : <div className="muted small">Loading documents…</div>}
      </div>
    </Modal>
  );

  if (!pa || !pa.has_plan) return <>{kinds.length > 0 && (
    <div style={{ padding: '8px 20px 0' }}>
      <Banner kind={blocking ? 'warn' : 'info'}>Updated terms: {rows.map((r) => r.kind_label || r.kind).join(', ')}. <button className="btn btn-sm btn-primary" style={{ marginLeft: 8 }} onClick={() => setLegalOpen(true)}>Review</button></Banner>
    </div>)}{legalModal}</>;

  return (
    <>
      {kinds.length > 0 && (
        <div style={{ padding: '8px 20px 0' }}>
          <Banner kind={blocking ? 'warn' : 'info'}>
            Updated terms{rows.length ? `: ${rows.map((r) => r.kind_label || r.kind).join(', ')}` : ` (${kinds.join(', ')})`}.{' '}
            <button className="btn btn-sm btn-primary" style={{ marginLeft: 8 }} onClick={() => { setLegalOpen(true); if (!rows.length) void loadLegal(false); }}>Review &amp; accept</button>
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
      {legalModal}
    </>
  );
}
