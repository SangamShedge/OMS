import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Lock, User } from 'lucide-react';
import { AuthLayout } from '../../components/AuthLayout';
import { TextField } from '../../components/Field';
import { Banner } from '../../components/Page';
import { checkLoginId } from '../../core/validate';
import { useAuth } from '../../core/auth';
import { fieldErrors } from '../../core/helpers';
import type { FieldErrors } from '../../models/common';
import './auth.css';

// Remember me (on by default): keeps the login after the browser closes and prefills the username / email.
// The password is never stored.
const REMEMBER_KEY = 'om_remember_user';
const REMEMBER_OFF = 'om_remember_off';

export default function Login() {
  const { login, notice, clearNotice } = useAuth();
  const [username, setUsername] = useState(() => { try { return window.localStorage.getItem(REMEMBER_KEY) ?? ''; } catch { return ''; } });
  const [remember, setRemember] = useState(() => { try { return window.localStorage.getItem(REMEMBER_KEY) !== null || window.localStorage.getItem(REMEMBER_OFF) === null; } catch { return true; } });
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [errs, setErrs] = useState<FieldErrors>({});
  const [error, setError] = useState('');

  async function submit() {
    if (busy) return;
    clearNotice();
    setError('');
    const idErr = checkLoginId(username);
    const e: FieldErrors = {};
    if (idErr) e.username = idErr;
    if (!password) e.password = 'Enter your password.';
    setErrs(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    // the request is unchanged: one field named `username` that holds a username OR an email
    const r = await login(username.trim(), password, remember);
    try {
      if (r.ok && remember) { window.localStorage.setItem(REMEMBER_KEY, username.trim()); window.localStorage.removeItem(REMEMBER_OFF); }
      else if (r.ok) { window.localStorage.removeItem(REMEMBER_KEY); window.localStorage.setItem(REMEMBER_OFF, '1'); }
    } catch { /* ignore */ }
    if (!r.ok) {
      const fields = fieldErrors(r);
      setErrs(fields);
      if (!fields.username && !fields.password) {
        setError(r.status >= 500 ? 'Sign-in is temporarily unavailable. Please try again in a moment.' : r.message || 'Unable to sign in. Please try again.');
      }
    }
    setBusy(false);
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
