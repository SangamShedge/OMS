import { OrgStatusBadge, StatusRequestDialog } from './CompanyStatus';
import { useCanOpen } from '../../core/canOpen';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeftRight, Building2, Power } from 'lucide-react';
import { Async, EmptyState } from '../../components/EmptyState';
import { Avatar } from '../../components/Avatar';
import { Card, PageHeader } from '../../components/Page';
import { ToneBadge } from '../../components/Badge';
import { useToast } from '../../components/Toast';
import { useAuth } from '../../core/auth';
import { useApi } from '../../core/useApi';
import type { Organization } from '../../models/accounts';
import * as accounts from '../../services/accounts';
import './organization.css';

type Org = Organization & { owner?: number | null };

/** All organizations I own or belong to: switch between them, and (owner only) close one down. */
export default function Organizations() {
  const nav = useNavigate(); const canOpen = useCanOpen(); const toast = useToast();
  const { profile, selectOrganization, refresh } = useAuth();
  const q = useApi(() => accounts.organizationList(), []);
  const [busy, setBusy] = useState<number | null>(null);
  const [closing, setClosing] = useState<Org | null>(null);
  const current = profile?.organization?.id;

  async function switchTo(o: Org) {
    setBusy(o.id);
    const err = await selectOrganization(o.id);
    setBusy(null);
    if (err) { toast.err(err); return; }
    nav('/dashboard', { replace: true });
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
                  <b>{o.organization_name}</b> <OrgStatusBadge status={(o as Org & { status?: string }).status} />
                  <span className="small muted">{[o.industry, o.city].filter(Boolean).join(' · ') || o.legal_name || '—'}</span>
                  <span className="org-card-tags">
                    {o.organization_code && <span className="tag-code">{o.organization_code}</span>}
                    {here && <ToneBadge tone="good">You are here</ToneBadge>}
                    {mine && <ToneBadge tone="info">Owner</ToneBadge>}
                  </span>
                </div>
              </div>
              <div className="org-card-actions">
                {here ? canOpen('/organization') && <button className="btn" onClick={() => nav('/organization')}><Building2 size={16} /> Details</button>
                  : <button className="btn btn-primary" disabled={busy === o.id} onClick={() => void switchTo(o)}><ArrowLeftRight size={16} /> Switch to it</button>}
                {mine && (o as Org & { status?: string }).status !== 'CLOSED' && <button className="btn btn-ghost danger" onClick={() => setClosing(o)}><Power size={16} /> Request deactivation</button>}
              </div>
            </div>;
          })}
        </div>}
    </Async>
    {closing && <StatusRequestDialog type="DEACTIVATE" organizationId={closing.id} info={{ name: closing.organization_name }} onClose={() => setClosing(null)} onDone={() => { q.reload(); if (closing.id === current) void refresh(); }} />}
  </div>;
}
