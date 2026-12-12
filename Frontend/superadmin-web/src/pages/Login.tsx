import { useState } from 'react';
import type { FormEvent } from 'react';
import { ArrowLeft, Building2, CircleAlert, CircleCheck, DatabaseBackup, Eye, EyeOff, KeyRound, LifeBuoy, Lock, Mail, MapPinned, User } from 'lucide-react';
import { useAuth } from '../core/auth';
import { Field, Spinner } from '../components/ui';
import * as api from '../services/api';

export default function Login() {
  const [mode, setMode] = useState<'login' | 'forgot'>('login');
  return (
    <div className="auth">
      <div className="auth-art">
        <img className="mark" src="/brand/mo-mark.webp" alt="" />
        <div>
          <h2>Run the whole platform from one place.</h2>
          <ul>
            <li><Building2 />Organizations, Owners And Members</li>
            <li><LifeBuoy />Support Queue Across Every Company</li>
            <li><MapPinned />Locations, Statutory Rates And Tax Rules</li>
            <li><DatabaseBackup />Database Backups And Restore</li>
          </ul>
        </div>
        <small style={{ color: '#5d6a85', position: 'relative', zIndex: 1 }}>My Office · Platform Console</small>
      </div>
      <div className="auth-form">
        <div className="box">{mode === 'login' ? <SignIn onForgot={() => setMode('forgot')} /> : <Forgot onBack={() => setMode('login')} />}</div>
      </div>
    </div>
  );
}

function SignIn({ onForgot }: { onForgot: () => void }) {
  const { signIn, notice } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(true);
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password) { setError('Enter your username and password.'); return; }
    setBusy(true); setError('');
    const err = await signIn(username, password, remember);
    setBusy(false);
    if (err) setError(err);
  };

  return (
    <form onSubmit={submit}>
      <h1>Sign In</h1>
      <p className="sub">Super admin access only.</p>
      {(error || notice) && <div className="alert bad mb"><CircleAlert />{error || notice}</div>}
      <div className="stack" style={{ gap: 14 }}>
        <Field label="Username Or Email">
          <div className="input-wrap"><User /><input className="input" autoFocus autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} /></div>
        </Field>
        <Field label="Password">
          <div className="input-wrap">
            <Lock />
            <input className="input" type={show ? 'text' : 'password'} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
            <button type="button" className="icon-btn suffix" onClick={() => setShow((s) => !s)} aria-label="Show password">{show ? <EyeOff /> : <Eye />}</button>
          </div>
        </Field>
      </div>
      <div className="row">
        <label className="check"><input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />Remember Me</label>
        <a href="#" onClick={(e) => { e.preventDefault(); onForgot(); }}>Forgot Password?</a>
      </div>
      <button className="btn primary" disabled={busy}>{busy && <Spinner />}Sign In</button>
    </form>
  );
}

function Forgot({ onBack }: { onBack: () => void }) {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [errors, setErrors] = useState<Record<string, string[]>>({});

  const go = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true); setError(''); setErrors({});
    if (step === 1) {
      const r = await api.sendOtp(email.trim());
      r.ok ? setStep(2) : (setError(r.message), setErrors(r.errors));
    } else if (step === 2) {
      const r = await api.verifyOtp(email.trim(), otp.trim());
      r.ok ? setStep(3) : (setError(r.message), setErrors(r.errors));
    } else if (step === 3) {
      const r = await api.forgotPassword(email.trim(), pw, pw2);
      r.ok ? setStep(4) : (setError(r.message), setErrors(r.errors));
    }
    setBusy(false);
  };

  return (
    <form onSubmit={go}>
      <a href="#" className="back-link" onClick={(e) => { e.preventDefault(); onBack(); }}><ArrowLeft size={14} />Back To Sign In</a>
      <h1>Reset Password</h1>
      <p className="sub">{['Enter your account email.', 'Enter the 6-digit code sent to your email.', 'Choose a new password.', ''][step - 1]}</p>
      {error && <div className="alert bad mb"><CircleAlert />{error}</div>}
      {step === 4 ? (
        <>
          <div className="alert ok mb"><CircleCheck />Password changed. Sign in with the new password.</div>
          <button type="button" className="btn primary" onClick={onBack}>Sign In</button>
        </>
      ) : (
        <>
          <div className="stack" style={{ gap: 14, marginBottom: 20 }}>
            {step === 1 && (
              <Field label="Email" error={errors.email?.[0]}>
                <div className="input-wrap"><Mail /><input className="input" type="email" autoFocus value={email} onChange={(e) => setEmail(e.target.value)} /></div>
              </Field>
            )}
            {step === 2 && (
              <Field label="Code" error={errors.otp?.[0]}>
                <div className="input-wrap"><KeyRound /><input className="input" inputMode="numeric" maxLength={6} autoFocus value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))} /></div>
              </Field>
            )}
            {step === 3 && (
              <>
                <Field label="New Password" error={errors.new_password?.[0]}>
                  <input className="input" type="password" autoFocus value={pw} onChange={(e) => setPw(e.target.value)} />
                </Field>
                <Field label="Confirm Password" error={errors.confirm_password?.[0]}>
                  <input className="input" type="password" value={pw2} onChange={(e) => setPw2(e.target.value)} />
                </Field>
              </>
            )}
          </div>
          <button className="btn primary" disabled={busy}>{busy && <Spinner />}{['Send Code', 'Verify Code', 'Save Password'][step - 1]}</button>
        </>
      )}
    </form>
  );
}
