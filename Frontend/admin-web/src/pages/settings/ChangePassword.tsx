import { useEffect, useState } from 'react';
import { Check, Lock } from 'lucide-react';
import { PageHeader, Card } from '../../components/Page';
import { TextField } from '../../components/Field';
import { useToast } from '../../components/Toast';
import { useAuth } from '../../core/auth';
import { fieldErrors, explain } from '../../core/helpers';
import { checkPassword, compact } from '../../core/validate';
import type { FieldErrors } from '../../models/common';
import * as accounts from '../../services/accounts';
import './settings.css';

export default function ChangePassword() {
  const { logout } = useAuth();
  const toast = useToast();
  const [o, setO] = useState(''); const [n, setN] = useState(''); const [c, setC] = useState('');
  const [errs, setErrs] = useState<FieldErrors>({}); const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  useEffect(() => { if (error) { toast.err(error); setError(''); } }, [error, toast]);

  const rules = [
    { ok: n.length >= 8, text: 'At least 8 characters' },
    { ok: /[A-Za-z]/.test(n) && /\d/.test(n), text: 'Letters and numbers' },
    { ok: n !== '' && n === c, text: 'Both new passwords match' },
    { ok: n !== '' && n !== o, text: 'Different from the current password' },
  ];

  async function save() {
    const e = compact({
      old_password: o ? '' : 'Enter your current password.',
      new_password: checkPassword(n, 'New password') || (n === o ? 'New password must be different.' : ''),
      confirm_password: n !== c ? 'The two passwords do not match.' : '',
    });
    setErrs(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    const r = await accounts.changePassword(o, n, c);
    setBusy(false);
    if (!r.ok) { setError(explain(r)); setErrs(fieldErrors(r)); return; }
    toast.result(r); logout(); // the old session should not stay open
  }

  return (
    <div className="pw-page">
      <PageHeader title="Change password" subtitle="You will be logged out afterwards and can log in with the new one." />
      <div className="split">
        <Card className="tips-card">
          <span className="tips-ico"><Lock size={26} /></span>
          <h3>A strong password</h3>
          <ul>{rules.map((r) => <li key={r.text} className={r.ok ? 'ok' : ''}><Check size={15} />{r.text}</li>)}</ul>
        </Card>
        <Card>
          <div className="stack">
            <TextField label="Current password" type="password" value={o} onChange={setO} error={errs.old_password} autoComplete="current-password" />
            <TextField label="New password" type="password" value={n} onChange={setN} error={errs.new_password} autoComplete="new-password" />
            <TextField label="Confirm new password" type="password" value={c} onChange={setC} error={errs.confirm_password} autoComplete="new-password" onEnter={save} />
            <div><button className="btn btn-primary" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Update password'}</button></div>
          </div>
        </Card>
      </div>
    </div>
  );
}
