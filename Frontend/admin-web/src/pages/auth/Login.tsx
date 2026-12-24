import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, KeyRound, LifeBuoy, Lock, Mail, Smartphone, User } from 'lucide-react';
import { AuthLayout } from '../../components/AuthLayout';
import { TextField } from '../../components/Field';
import { Banner } from '../../components/Page';
import { checkLoginId } from '../../core/validate';
import { useAuth } from '../../core/auth';
import { fieldErrors } from '../../core/helpers';
import { resend2fa } from '../../services/accounts';
import { GoogleButton } from '../../components/GoogleButton';
import { GOOGLE_REASON } from '../../core/google';
import type { TwoFactorChallenge } from '../../services/accounts';
import type { FieldErrors } from '../../models/common';
import './auth.css';

// Remember me (on by default): keeps the login after the browser closes and prefills the username / email.
// The password is never stored.
const REMEMBER_KEY = 'om_remember_user';
const REMEMBER_OFF = 'om_remember_off';

export default function Login() {
  const { login, loginGoogle, verify2fa, notice, clearNotice } = useAuth();
  const [username, setUsername] = useState(() => { try { return window.localStorage.getItem(REMEMBER_KEY) ?? ''; } catch { return ''; } });
  const [remember, setRemember] = useState(() => { try { return window.localStorage.getItem(REMEMBER_KEY) !== null || window.localStorage.getItem(REMEMBER_OFF) === null; } catch { return true; } });
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [errs, setErrs] = useState<FieldErrors>({});
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [challenge, setChallenge] = useState<TwoFactorChallenge | null>(null);
  const [code, setCode] = useState('');
  const [trust, setTrust] = useState(true);
  const [cooldown, setCooldown] = useState(0);
  // batch 61: 'code' = the challenge's own channel (email or authenticator app), 'recovery' = a recovery code
  const [mode, setMode] = useState<'code' | 'recovery'>('code');

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  function persistUser() {
    try {
      if (remember) { window.localStorage.setItem(REMEMBER_KEY, username.trim()); window.localStorage.removeItem(REMEMBER_OFF); }
      else { window.localStorage.removeItem(REMEMBER_KEY); window.localStorage.setItem(REMEMBER_OFF, '1'); }
    } catch { /* ignore */ }
  }

  async function submit() {
    if (busy) return;
    clearNotice();
    setError(''); setInfo('');
    const idErr = checkLoginId(username);
    const e: FieldErrors = {};
    if (idErr) e.username = idErr;
    if (!password) e.password = 'Enter your password.';
    setErrs(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    const r = await login(username.trim(), password, remember);
    if (r.ok && r.data && 'two_factor_required' in r.data && r.data.two_factor_required) {
      persistUser();
      openChallenge(r.data, r.message);
      setBusy(false);
      return;
    }
    if (r.ok) persistUser();
    if (!r.ok) {
      const fields = fieldErrors(r);
      setErrs(fields);
      if (!fields.username && !fields.password) {
        setError(r.status >= 500 ? 'Sign-in is temporarily unavailable. Please try again in a moment.' : r.message || 'Unable to sign in. Please try again.');
      }
    }
    setBusy(false);
  }

  /** Show the code screen for a 2-step challenge (password or Google sign-in). */
  function openChallenge(c: TwoFactorChallenge, message?: string) {
    setChallenge(c);
    setMode('code');
    setCode('');
    setTrust((c.trust_device_days ?? 0) > 0);
    const app = c.channel === 'APP';
    setCooldown(app ? 0 : 60);
    if (!app && c.email_sent === false) { setInfo(''); setError(message || 'We could not send the code. Press "Resend code" in a minute.'); setCooldown(0); }
    else setInfo(app ? '' : (message || ''));
  }

  /** batch 61: the Google button returned an id_token. */
  async function onGoogle(idToken: string) {
    if (busy) return;
    clearNotice(); setError(''); setInfo('');
    setBusy(true);
    const r = await loginGoogle(idToken, remember);
    setBusy(false);
    if (r.ok && r.data && 'two_factor_required' in r.data && r.data.two_factor_required) { openChallenge(r.data, r.message); return; }
    if (!r.ok) {
      const reason = String((r.raw?.data as { reason?: string } | null | undefined)?.reason ?? '');
      setError(r.status >= 500 && reason !== 'NOT_CONFIGURED' ? 'Google sign-in is temporarily unavailable. Please try again, or sign in with your password.'
        : r.message || GOOGLE_REASON[reason] || 'Google sign-in did not work. Sign in with your password.');
    }
  }

  async function submit2fa() {
    if (busy || !challenge) return;
    const value = mode === 'recovery' ? code.trim().replace(/\s+/g, '') : code.trim();
    if (value.length < (mode === 'recovery' ? 6 : 4)) { setError(mode === 'recovery' ? 'Enter one of your recovery codes.' : 'Enter the verification code.'); return; }
    setBusy(true); setError('');
    const r = await verify2fa(challenge.challenge_token, value, trust, remember, mode === 'recovery' ? 'RECOVERY' : undefined);
    if (!r.ok) {
      if (r.status === 410) { setChallenge(null); setCode(''); }
      setError(r.message || (mode === 'recovery' ? 'That recovery code did not work.' : 'Invalid verification code.'));
    }
    setBusy(false);
  }

  /** Resend the email code, or (method EMAIL) switch an authenticator-app sign-in to an email code. */
  async function doResend(method?: 'EMAIL') {
    if (busy || !challenge || (!method && cooldown > 0)) return;
    setBusy(true); setError('');
    const r = await resend2fa(challenge.challenge_token, method);
    setBusy(false);
    if (r.ok) {
      setChallenge((c) => (c ? { ...c, channel: 'EMAIL', sent_to: r.data?.sent_to ?? c.sent_to, email_sent: true } : c));
      setMode('code'); setCode('');
      setInfo(r.message || 'A new code was sent.'); setCooldown(60);
    } else if (r.status === 410) { setChallenge(null); setError(r.message || 'Code expired. Sign in again.'); }
    else {
      if (method && r.data?.sent_to) setChallenge((c) => (c ? { ...c, channel: 'EMAIL', sent_to: r.data?.sent_to, email_sent: false } : c));
      setError(r.message || 'Could not send the code.'); setCooldown(method ? 60 : cooldown);
    }
  }

  if (challenge) {
    const app = challenge.channel === 'APP';
    const methods = challenge.methods ?? [];
    const canEmail = app && methods.includes('EMAIL');
    const canRecovery = methods.includes('RECOVERY');
    const recovery = mode === 'recovery';
    const lead = recovery
      ? 'Enter one of the recovery codes you saved when you set up your authenticator app. Each code works once.'
      : app ? 'Enter the 6-digit code from your authenticator app.'
        : `${info || `Enter the code sent to ${challenge.sent_to || 'your email'}.`}${challenge.expires_in_minutes ? ` Expires in ${challenge.expires_in_minutes} min.` : ''}`;
    return (
      <AuthLayout title={recovery ? 'Use a recovery code' : 'Verify sign in'} lead={lead}>
        <div className="login-page stack">
          {error && <div role="alert"><Banner kind="error">{error}</Banner></div>}
          {recovery
            ? <TextField key="rc" label="Recovery code" kind="no-space" maxLength={24} value={code} onChange={setCode} autoFocus autoComplete="one-time-code"
                placeholder="For example 4f7k-2m9q" left={<LifeBuoy size={18} />} onEnter={submit2fa} />
            : <TextField key="otp" label={app ? 'Code from your authenticator app' : 'Verification code'} kind="digits" maxLength={6} value={code} onChange={setCode} autoFocus autoComplete="one-time-code"
                placeholder="6-digit code" left={app ? <Smartphone size={18} /> : <KeyRound size={18} />} onEnter={submit2fa} />}
          {(challenge.trust_device_days ?? 0) > 0 && (
            <label className="remember"><input type="checkbox" checked={trust} onChange={(e) => setTrust(e.target.checked)} /> Trust this device for {challenge.trust_device_days} days</label>
          )}
          <button className="btn btn-primary btn-block" disabled={busy || code.trim().length < (recovery ? 6 : 4)} onClick={submit2fa}>
            {busy ? 'Verifying…' : 'Verify & sign in'}
          </button>
          {(canEmail || canRecovery || recovery) && (
            <div className="twofa-links">
              {recovery
                ? <button type="button" className="link-btn" onClick={() => { setMode('code'); setCode(''); setError(''); }}>{app ? 'Use the code from my app instead' : 'Use the emailed code instead'}</button>
                : canRecovery && <button type="button" className="link-btn" onClick={() => { setMode('recovery'); setCode(''); setError(''); }}><LifeBuoy size={14} style={{ verticalAlign: -2 }} /> Use a recovery code</button>}
              {canEmail && !recovery && <button type="button" className="link-btn" disabled={busy} onClick={() => void doResend('EMAIL')}><Mail size={14} style={{ verticalAlign: -2 }} /> Send code by email instead</button>}
            </div>
          )}
          <div className="row-between">
            <button type="button" className="btn btn-sm" onClick={() => { setChallenge(null); setError(''); setInfo(''); }}><ArrowLeft size={14} /> Back to sign in</button>
            {!app && !recovery && (
              <button type="button" className="btn btn-sm" disabled={busy || cooldown > 0} onClick={() => void doResend()}>
                {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend code'}
              </button>
            )}
          </div>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title="Sign in" lead="Welcome back. Enter your details to continue.">
      <div className="login-page stack">
        {notice && <Banner kind="success">{notice}</Banner>}
        {error && <div role="alert"><Banner kind="error">{error}</Banner></div>}
        <TextField label="Username or email" kind="no-space" value={username} onChange={setUsername} autoFocus={!username} autoComplete="username"
          placeholder="Enter your username or email" left={<User size={18} />} error={errs.username} onEnter={submit} />
        <TextField label="Password" type="password" value={password} onChange={setPassword} autoComplete="current-password"
          placeholder="Enter your password" left={<Lock size={18} />} error={errs.password} onEnter={submit} />
        <div className="row-between">
          <label className="remember"><input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} /> Remember me</label>
          <Link to="/forgot-password">Forgot password?</Link>
        </div>
        <button className="btn btn-primary btn-block" disabled={busy} onClick={submit}>{busy ? 'Signing in…' : 'Sign in'}</button>
        <GoogleButton disabled={busy} onCredential={(t) => void onGoogle(t)} />
      </div>
    </AuthLayout>
  );
}
