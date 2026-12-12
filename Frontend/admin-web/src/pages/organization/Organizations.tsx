import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeftRight, Building2, Power } from 'lucide-react';
import { Async, EmptyState } from '../../components/EmptyState';
import { Avatar } from '../../components/Avatar';
import { Card, PageHeader } from '../../components/Page';
import { Modal } from '../../components/Modal';
import { TextField } from '../../components/Field';
import { ToneBadge } from '../../components/Badge';
import { useToast } from '../../components/Toast';
import { useAuth } from '../../core/auth';
import { explain } from '../../core/helpers';
import { useApi } from '../../core/useApi';
import type { Organization } from '../../models/accounts';
import * as accounts from '../../services/accounts';
import './organization.css';

type Org = Organization & { owner?: number | null };

/** All organizations I own or belong to: switch between them, and (owner only) close one down. */
export default function Organizations() {
  const nav = useNavigate(); const toast = useToast();
  const { profile, selectOrganization, refresh } = useAuth();
  const q = useApi(() => accounts.organizationList(), []);
  const [busy, setBusy] = useState<number | null>(null);
  const [closing, setClosing] = useState<Org | null>(null);
  const [typed, setTyped] = useState('');
  const current = profile?.organization?.id;

  async function switchTo(o: Org) {
    setBusy(o.id);
    const err = await selectOrganization(o.id);
    setBusy(null);
    if (err) { toast.err(err); return; }
    nav('/dashboard', { replace: true });
  }
  async function deactivate() {
    if (!closing) return;
    setBusy(closing.id);
    const r = await accounts.organizationDeactivate(closing.id);
    setBusy(null);
    if (!r.ok) { toast.err(explain(r)); return; }
    toast.result(r); setClosing(null);
    if (closing.id === current) await refresh(); else q.reload();
  }

  const rows = (q.data ?? []) as Org[];
  return <div className="page stack">
    <PageHeader title="Organizations" subtitle="Every organization you own or belong to. Switch to work in another one." />
    <Async loading={q.loading && !q.data} error={q.error} hasData={!!q.data} onRetry={q.retry}>
      {rows.length === 0 ? <Card><EmptyState title="No organizations" /></Card> :
        <div className="org-grid">
          {rows.map((o) => {
            const mine = o.owner === profile?.id; const here = o.id === current;
            return <div key={o.id} className={`card org-card ${here ? 'current' : ''}`}>
              <div className="org-card-head">
                <Avatar name={o.organization_name} src={o.logo} size={52} square />
                <div className="org-card-id">
                  <b>{o.organization_name}</b>
                  <span className="small muted">{[o.industry, o.city].filter(Boolean).join(' · ') || o.legal_name || '—'}</span>
                  <span className="org-card-tags">
                    {o.organization_code && <span className="tag-code">{o.organization_code}</span>}
                    {here && <ToneBadge tone="good">You are here</ToneBadge>}
                    {mine && <ToneBadge tone="info">Owner</ToneBadge>}
                  </span>
                </div>
              </div>
              <div className="org-card-actions">
                {here ? <button className="btn" onClick={() => nav('/organization')}><Building2 size={16} /> Details</button>
                  : <button className="btn btn-primary" disabled={busy === o.id} onClick={() => void switchTo(o)}><ArrowLeftRight size={16} /> Switch to it</button>}
                {mine && <button className="btn btn-ghost danger" onClick={() => { setClosing(o); setTyped(''); }}><Power size={16} /> Deactivate</button>}
              </div>
            </div>;
          })}
        </div>}
    </Async>
    <Modal open={!!closing} title="Deactivate organization" onClose={() => setClosing(null)} width={500}
      footer={<><button className="btn" onClick={() => setClosing(null)}>Cancel</button>
        <button className="btn btn-danger" disabled={busy !== null || typed.trim() !== closing?.organization_name.trim()} onClick={() => void deactivate()}>Deactivate</button></>}>
      {closing && <div className="stack-sm">
        <p>Everyone, including you, loses access to <b>{closing.organization_name}</b>. Its data is kept, but nobody can sign in to it until the platform team turns it back on.</p>
        <TextField label={`Type “${closing.organization_name}” to confirm`} value={typed} onChange={setTyped} />
      </div>}
    </Modal>
  </div>;
}
