import { useState } from 'react';
import { KeyRound, LockOpen, RotateCcw, Send } from 'lucide-react';
import { InfoSection } from '../../components/Detail';
import { ToneBadge } from '../../components/Badge';
import { useToast } from '../../components/Toast';
import { useConfirm } from '../../components/ConfirmDialog';
import { useAuth } from '../../core/auth';
import { fmtDateTime } from '../../core/format';
import type { Employee, LoginStatus } from '../../models/employees';
import * as svc from '../../services/employees';
import * as accounts from '../../services/accounts';
import { Modal } from '../../components/Modal';
import { Banner } from '../../components/Page';

/** Batch 51: whether the person can sign in, when the welcome email went, and whether the temporary password is still used. */
export function LoginBox({ e }: { e: Employee }) {
  const toast = useToast(); const confirm = useConfirm(); const { can } = useAuth();
  const [st, setSt] = useState<LoginStatus>(e.login_status!);
  const [busy, setBusy] = useState(false);
  const [reset, setReset] = useState(false);
  if (!st.has_login) return null;
  // batch 57: a login locked by wrong passwords can be opened again
  async function unlock() {
    setBusy(true); const r = await accounts.unlockLogin(e.id); setBusy(false); toast.result(r);
  }
  async function resend() {
    if (!(await confirm({ title: 'Resend login email', message: `A new temporary password and sign-in link will be emailed to ${e.full_name}. The old ones stop working.`, confirmText: 'Send email' }))) return;
    setBusy(true); const r = await svc.resendLogin(e.id); setBusy(false); toast.result(r);
    if (r.ok) setSt((s) => ({ ...s, email_sent_at: new Date().toISOString(), password_is_temporary: true }));
  }
  return (<>
    <InfoSection icon={<KeyRound size={16} />} title="Login" cols={3}
      actions={(can('employee.create_user') || can('employee.update')) ? <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
        {can('employee.update') && <button className="btn btn-sm" disabled={busy} onClick={() => void unlock()} title="Opens a login locked after too many wrong passwords"><LockOpen size={14} /> Unlock sign-in</button>}
        {can('employee.update') && <button className="btn btn-sm" disabled={busy} onClick={() => setReset(true)} title="For a lost phone, wrong email or codes not arriving"><RotateCcw size={14} /> Reset 2-step sign-in</button>}
        {can('employee.create_user') && <button className="btn btn-sm" disabled={busy} onClick={() => void resend()}><Send size={14} /> {busy ? 'Sending…' : 'Resend login email'}</button>}
      </div> : undefined}
      rows={[
        ['Username', <b key="u" className="mono">{st.username}</b>],
        ['Login email sent', st.email_sent_at ? fmtDateTime(st.email_sent_at) : '—'],
        ['Password', st.password_is_temporary ? <ToneBadge key="p" tone="pending">Temporary password still in use</ToneBadge> : <ToneBadge key="p" tone="good">Set by the employee</ToneBadge>],
        ['Last sign-in', st.last_login ? fmtDateTime(st.last_login) : 'Never'],
      ]} />
    {reset && <ResetTwoFactorDialog employeeId={e.id} name={e.full_name} onClose={() => setReset(false)} />}
  </>);
}

/** Batch 61: reset someone's 2-step sign-in (lost phone, wrong email, codes not arriving). Perm employee.update. */
function ResetTwoFactorDialog({ employeeId, name, onClose }: { employeeId: number; name: string; onClose: () => void }) {
  const toast = useToast();
  const [skip, setSkip] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function go() {
    setBusy(true); setError('');
    const r = await accounts.resetTwoFactor(employeeId, skip);
    setBusy(false);
    if (!r.ok) { setError(r.message || 'Could not reset 2-step sign-in.'); return; }
    const until = r.data?.skip_until ? ` No code is asked until ${fmtDateTime(r.data.skip_until)} (one sign-in).` : '';
    const dev = r.data?.devices_forgotten ? ` ${r.data.devices_forgotten} remembered device(s) forgotten.` : '';
    toast.ok(`2-step sign-in reset for ${name}.${dev}${until}`);
    onClose();
  }
  return (
    <Modal open title="Reset 2-step sign-in" onClose={onClose} width={480}
      footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn btn-danger" disabled={busy} onClick={() => void go()}>{busy ? 'Resetting…' : 'Reset'}</button></>}>
      <div className="stack">
        <p>For {name}: removes their authenticator app and recovery codes, forgets remembered devices and ends sign-ins waiting for a code. Codes come by email again until they set up the app. They are told by email.</p>
        <label className="row" style={{ gap: 8, alignItems: 'flex-start' }}>
          <input type="checkbox" checked={skip} onChange={(ev) => setSkip(ev.target.checked)} style={{ marginTop: 3 }} />
          <span>Allow one sign-in without a code (24 hours)<span className="small muted" style={{ display: 'block' }}>Use when they cannot get codes at all, for example a wrong email address. The company rule applies again after that sign-in.</span></span>
        </label>
        {error && <Banner kind="error">{error}</Banner>}
      </div>
    </Modal>
  );
}
