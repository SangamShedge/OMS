import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AuthLayout } from '../../components/AuthLayout';
import { TextField } from '../../components/Field';
import * as accounts from '../../services/accounts';
import { fieldErrors, explain } from '../../core/helpers';
import type { FieldErrors } from '../../models/common';
import { useToast } from '../../components/Toast';
import './auth.css';

const PURPOSE = 'FORGOT_PASSWORD';
const RESTART = /no otp found|expired|maximum otp attempts/i;

/** 3 steps, gated in the UI: send OTP -> verify OTP -> new password. */
export default function ForgotPassword({ onDone }: { onDone: (message: string) => void }) {
  const toast = useToast();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [errs, setErrs] = useState<FieldErrors>({});
  const [expires, setExpires] = useState<number | null>(null);
  const [now, setNow] = useState(Date.now());
  const [resendAt, setResendAt] = useState(0);

  useEffect(() => {
    if (step !== 2) return;
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [step]);

  // errors appear as popup cards
  useEffect(() => { if (error) { toast.err(error); setError(''); } }, [error, toast]);

  const left = expires ? Math.max(0, Math.floor((expires - now) / 1000)) : 0;
  const resendIn = Math.max(0, Math.ceil((resendAt - now) / 1000));

  function restart(msg: string) { setStep(1); setOtp(''); setError(msg); setExpires(null); }

  async function send() {
    if (busy) return;
    if (!email.trim()) { setError('Enter your email.'); return; }
    setBusy(true); setError(''); setErrs({});
    const r = await accounts.sendOtp(email.trim(), PURPOSE);
    setBusy(false);
    if (!r.ok) { setError(explain(r)); setErrs(fieldErrors(r)); return; }
    const exp = r.data?.expires_at ? Date.parse(r.data.expires_at) : NaN;
    setExpires(Number.isNaN(exp) ? Date.now() + 5 * 60000 : exp);
    setNow(Date.now()); setResendAt(Date.now() + 30000);
    setOtp(''); setStep(2); toast.result(r);
  }

  async function verify() {
    if (busy) return;
    if (otp.length !== 6) { setError('Enter the 6-digit code.'); return; }
    setBusy(true); setError('');
    const r = await accounts.verifyOtp(email.trim(), otp, PURPOSE);
    setBusy(false);
    if (r.ok) { setStep(3); return; }
    if (RESTART.test(r.message)) { restart(r.message); return; }
    const rem = r.data?.remaining_attempts;
    setError(rem != null ? `${r.message} (${rem} attempts left)` : r.message);
  }

  async function reset() {
    if (busy) return;
    setBusy(true); setError(''); setErrs({});
    const r = await accounts.forgotPassword(email.trim(), pw, pw2);
    setBusy(false);
    if (!r.ok) { setError(explain(r)); setErrs(fieldErrors(r)); return; }
    onDone('Password updated. Please log in.');
  }

  const titles = ['Forgot password', 'Enter the code', 'New password'];
  return (
    <AuthLayout title={titles[step - 1]} lead={step === 1 ? 'We will email you a one-time code.' : step === 2 ? `Code sent to ${email}.` : 'Choose a new password.'}>
      <div className="forgot-page stack">
        <div className="steps">{[1, 2, 3].map((n) => <span key={n} className={n <= step ? 'on' : ''} />)}</div>
        {step === 1 && <>
          <TextField label="Email" type="email" value={email} onChange={setEmail} autoFocus error={errs.email} onEnter={send} />
          <button className="btn btn-primary btn-block" disabled={busy} onClick={send}>{busy ? 'Sending…' : 'Send code'}</button>
        </>}
        {step === 2 && <>
          <div className="field"><label>6-digit code</label>
            <input className="input otp-input" inputMode="numeric" maxLength={6} value={otp} autoFocus
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))} onKeyDown={(e) => { if (e.key === 'Enter') void verify(); }} />
            <span className="hint">{left > 0 ? `Expires in ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : 'Code expired. Send a new one.'}</span>
          </div>
          <button className="btn btn-primary btn-block" disabled={busy || left === 0} onClick={verify}>{busy ? 'Checking…' : 'Verify'}</button>
          <button className="btn btn-block" disabled={busy || resendIn > 0} onClick={send}>{resendIn > 0 ? `Resend in ${resendIn}s` : 'Resend code'}</button>
        </>}
        {step === 3 && <>
          <TextField label="New password" type="password" value={pw} onChange={setPw} autoFocus error={errs.new_password} autoComplete="new-password" />
          <TextField label="Confirm password" type="password" value={pw2} onChange={setPw2} error={errs.confirm_password} autoComplete="new-password" onEnter={reset} />
          <button className="btn btn-primary btn-block" disabled={busy} onClick={reset}>{busy ? 'Saving…' : 'Update password'}</button>
        </>}
        <div className="login-links"><Link to="/login">Back to log in</Link></div>
      </div>
    </AuthLayout>
  );
}
