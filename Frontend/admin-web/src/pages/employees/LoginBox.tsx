import { useState } from 'react';
import { KeyRound, Send } from 'lucide-react';
import { InfoSection } from '../../components/Detail';
import { ToneBadge } from '../../components/Badge';
import { useToast } from '../../components/Toast';
import { useConfirm } from '../../components/ConfirmDialog';
import { useAuth } from '../../core/auth';
import { fmtDateTime } from '../../core/format';
import type { Employee, LoginStatus } from '../../models/employees';
import * as svc from '../../services/employees';

/** Batch 51: whether the person can sign in, when the welcome email went, and whether the temporary password is still used. */
export function LoginBox({ e }: { e: Employee }) {
  const toast = useToast(); const confirm = useConfirm(); const { can } = useAuth();
  const [st, setSt] = useState<LoginStatus>(e.login_status!);
  const [busy, setBusy] = useState(false);
  if (!st.has_login) return null;
  async function resend() {
    if (!(await confirm({ title: 'Resend login email', message: `A new temporary password and sign-in link will be emailed to ${e.full_name}. The old ones stop working.`, confirmText: 'Send email' }))) return;
    setBusy(true); const r = await svc.resendLogin(e.id); setBusy(false); toast.result(r);
    if (r.ok) setSt((s) => ({ ...s, email_sent_at: new Date().toISOString(), password_is_temporary: true }));
  }
  return (
    <InfoSection icon={<KeyRound size={16} />} title="Login" cols={3}
      actions={can('employee.create_user') ? <button className="btn btn-sm" disabled={busy} onClick={() => void resend()}><Send size={14} /> {busy ? 'Sending…' : 'Resend login email'}</button> : undefined}
      rows={[
        ['Username', <b key="u" className="mono">{st.username}</b>],
        ['Login email sent', st.email_sent_at ? fmtDateTime(st.email_sent_at) : '—'],
        ['Password', st.password_is_temporary ? <ToneBadge key="p" tone="pending">Temporary password still in use</ToneBadge> : <ToneBadge key="p" tone="good">Set by the employee</ToneBadge>],
        ['Last sign-in', st.last_login ? fmtDateTime(st.last_login) : 'Never'],
      ]} />
  );
}
