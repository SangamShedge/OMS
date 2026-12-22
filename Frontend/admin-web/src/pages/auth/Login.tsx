import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, KeyRound, Lock, User } from 'lucide-react';
import { AuthLayout } from '../../components/AuthLayout';
import { TextField } from '../../components/Field';
import { Banner } from '../../components/Page';
import { checkLoginId } from '../../core/validate';
import { useAuth } from '../../core/auth';
import { fieldErrors } from '../../core/helpers';
import { resend2fa } from '../../services/accounts';
import type { TwoFactorChallenge } from '../../services/accounts';
import type { FieldErrors } from '../../models/common';
import './auth.css';

// Remember me (on by default): keeps the login after the browser closes and prefills the username / email.
// The password is never stored.
const REMEMBER_KEY = 'om_remember_user';
const REMEMBER_OFF = 'om_remember_off';

export default function Login() {
  const { login, verify2fa, notice, clearNotice } = useAuth();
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
      setChallenge(r.data);
      setInfo(r.message || `Enter the code sent to ${r.data.sent_to || 'your email'}.`);
      setCode('');
      setTrust((r.data.trust_device_days ?? 0) > 0);
      setCooldown(60);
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

  async function submit2fa() {
    if (busy || !challenge) return;
    if (code.trim().length < 4) { setError('Enter the verification code.'); return; }
    setBusy(true); setError('');
    const r = await verify2fa(challenge.challenge_token, code.trim(), trust, remember);
    if (!r.ok) {
      if (r.status === 410) { setChallenge(null); setCode(''); }
      setError(r.message || 'Invalid verification code.');
    }
    setBusy(false);
  }

  async function doResend() {
    if (busy || !challenge || cooldown > 0) return;
    setBusy(true); setError('');
    const r = await resend2fa(challenge.challenge_token);
    setBusy(false);
    if (r.ok) { setInfo(r.message || 'A new code was sent.'); setCooldown(60); }
    else if (r.status === 410) { setChallenge(null); setError(r.message || 'Code expired. Sign in again.'); }
    else setError(r.message || 'Could not resend code.');
  }

  if (challenge) {
    return (
      <AuthLayout title="Verify sign in" lead={`${info || `Enter the code sent to ${challenge.sent_to || 'your email'}.`}${challenge.expires_in_minutes ? ` Expires in ${challenge.expires_in_minutes} min.` : ''}`}>
        <div className="login-page stack">
          {error && <div role="alert"><Banner kind="error">{error}</Banner></div>}
          <TextField label="Verification code" kind="digits" maxLength={6} value={code} onChange={setCode} autoFocus
            placeholder="6-digit code" left={<KeyRound size={18} />} onEnter={submit2fa} />
          {(challenge.trust_device_days ?? 0) > 0 && (
            <label className="remember"><input type="checkbox" checked={trust} onChange={(e) => setTrust(e.target.checked)} /> Trust this device for {challenge.trust_device_days} days</label>
          )}
          <button className="btn btn-primary btn-block" disabled={busy || code.trim().length < 4} onClick={submit2fa}>
            {busy ? 'Verifying…' : 'Verify & sign in'}
          </button>
          <div className="row-between">
            <button type="button" className="btn btn-sm" onClick={() => { setChallenge(null); setError(''); }}><ArrowLeft size={14} /> Back to sign in</button>
            <button type="button" className="btn btn-sm" disabled={busy || cooldown > 0} onClick={() => void doResend()}>
              {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend code'}
            </button>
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
      </div>
    </AuthLayout>
  );
}
