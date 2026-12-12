import { useState } from 'react';
import { ChevronRight, LogOut } from 'lucide-react';
import { useAuth } from '../../core/auth';
import { Avatar } from '../../components/Avatar';
import { Banner } from '../../components/Page';
import { AuthLayout } from '../../components/AuthLayout';
import './auth.css';

export function OrgPicker() {
  const { organizations, selectOrganization, logout } = useAuth();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState<number | null>(null);
  async function pick(id: number) {
    if (busy !== null) return;
    setBusy(id); setError('');
    const e = await selectOrganization(id);
    if (e) setError(e);
    setBusy(null);
  }
  return (
    <AuthLayout compact title="Choose an organization" lead="Select the workspace you want to open.">
      {error && <div role="alert"><Banner kind="error">{error}</Banner></div>}
      <div className="org-picker-list" role="group" aria-label="Available organizations" aria-busy={busy !== null}>
      {organizations.map((o) => (
        <button key={o.id} type="button" className="org-choice" disabled={busy !== null} onClick={() => void pick(o.id)}>
          <span className="org-choice-avatar" aria-hidden="true"><Avatar name={o.organization_name} src={o.logo} size={40} /></span>
          <b>{o.organization_name}</b>
          {busy === o.id ? <span className="small muted">Opening…</span> : <ChevronRight size={18} aria-hidden="true" />}
        </button>
      ))}
      </div>
      <button className="btn btn-ghost org-picker-logout" disabled={busy !== null} onClick={logout}><LogOut size={16} aria-hidden="true" />Log out</button>
    </AuthLayout>
  );
}

export function NoAccess() {
  const { logout } = useAuth();
  return (
    <div className="orgpick-page stack">
      <h1>No organization access</h1>
      <Banner kind="warn">Your account is not linked to an active organization. Ask the organization owner to add you.</Banner>
      <button className="btn" onClick={logout}>Log out</button>
    </div>
  );
}
