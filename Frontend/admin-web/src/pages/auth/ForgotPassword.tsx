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
  // batch 64: people with an authenticator app also give its code (or a recovery code) with the new password
  const [second, setSecond] = useState<accounts.SecondStep | null>(null);
  const [useRecovery, setUseRecovery] = useState(false);
  const [code2, setCode2] = useState('');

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
    if (r.ok) { setSecond(r.data?.second_step?.required ? r.data.second_step : null); setUseRecovery(false); setCode2(''); setStep(3); return; }
    if (RESTART.test(r.message)) { restart(r.message); return; }
    const rem = r.data?.remaining_attempts;
    setError(rem != null ? `${r.message} (${rem} attempts left)` : r.message);
  }

  async function reset() {
    if (busy) return;
    setBusy(true); setError(''); setErrs({});
    if (second?.required && !code2.trim()) { setErrs({ code2: useRecovery ? 'Enter one of your recovery codes.' : 'Enter the 6-digit code from your authenticator app.' }); return; }
    const extra = second?.required ? (useRecovery ? { recovery_code: code2.trim() } : { totp_code: code2.trim() }) : undefined;
    const r = await accounts.forgotPassword(email.trim(), pw, pw2, extra);
    setBusy(false);
    if (!r.ok) {
      if (r.data?.second_step?.required && !second) { setSecond(r.data.second_step); setError(r.data.second_step.message || 'Enter the code from your authenticator app.'); return; }
      if (RESTART.test(r.message) || r.data?.remaining_attempts === 0) { restart(r.message); return; }
      const fe = fieldErrors(r);
      if (fe.totp_code || fe.recovery_code) fe.code2 = fe.totp_code || fe.recovery_code;
      setError(explain(r)); setErrs(fe); return;
    }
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
          <TextField label="Confirm password" type="password" value={pw2} onChange={setPw2} error={errs.confirm_password} autoComplete="new-password" onEnter={second?.required ? undefined : reset} />
          {second?.required && (
            <div className="stack-sm forgot-second">
              <div className="small muted">{second.message || 'Your account uses an authenticator app, so we need its code too.'}</div>
              {useRecovery
                ? <TextField label="Recovery code" value={code2} onChange={setCode2} error={errs.code2} placeholder="e.g. 7KQ2-M9XD" kind="no-space" onEnter={reset} hint="Each recovery code works once." />
                : <div className="field"><label>Code from your authenticator app</label>
                  <input className="input otp-input" inputMode="numeric" maxLength={6} value={code2} autoComplete="one-time-code"
                    onChange={(e) => setCode2(e.target.value.replace(/\D/g, ''))} onKeyDown={(e) => { if (e.key === 'Enter') void reset(); }} />
                  {errs.code2 && <span className="err" role="alert">{errs.code2}</span>}</div>}
              {(second.methods ?? ['RECOVERY']).includes('RECOVERY') && (
                <button type="button" className="link-btn" onClick={() => { setUseRecovery((v) => !v); setCode2(''); setErrs({}); }}>
                  {useRecovery ? 'Use the authenticator app instead' : 'Use a recovery code instead'}
                </button>
              )}
            </div>
          )}
          <button className="btn btn-primary btn-block" disabled={busy} onClick={reset}>{busy ? 'Saving…' : 'Update password'}</button>
        </>}
        <div className="login-links"><Link to="/login">Back to log in</Link></div>
      </div>
    </AuthLayout>
  );
}
