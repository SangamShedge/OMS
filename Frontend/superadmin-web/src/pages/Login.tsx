import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { ArrowLeft, Building2, CircleAlert, CircleCheck, DatabaseBackup, Eye, EyeOff, KeyRound, LifeBuoy, Lock, Mail, MapPinned, ShieldCheck, User } from 'lucide-react';
import { useAuth } from '../core/auth';
import { Field, Spinner } from '../components/ui';
import * as api from '../services/api';
import { check, rules as R } from '../core/validate';
import GoogleButton from '../components/GoogleButton';
import OtpInput from '../components/OtpInput';
import type { TwoFactorChallenge } from '../services/api';
import type { SignInResult } from '../core/auth';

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
        <small style={{ color: '#5d6a85', position: 'relative', zIndex: 1 }}>My Office HRMS · Platform Console</small>
      </div>
      <div className="auth-form">
        <div className="auth-mobile-brand">
          <img src="/brand/mo-mark.webp" alt="" />
          <div><b>My Office <span className="hrms">HRMS</span></b><small>Platform Console</small></div>
        </div>
        <div className="box">{mode === 'login' ? <SignIn onForgot={() => setMode('forgot')} /> : <Forgot onBack={() => setMode('login')} />}</div>
      </div>
    </div>
  );
}

function SignIn({ onForgot }: { onForgot: () => void }) {
  const { signIn, signInGoogle, complete2fa, notice } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(true);
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [challenge, setChallenge] = useState<TwoFactorChallenge | null>(null);
  const [code, setCode] = useState('');
  const [trust, setTrust] = useState(true);
  const [cooldown, setCooldown] = useState(0);
  const [recovery, setRecovery] = useState(false);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password) { setError('Enter your username and password.'); return; }
    setBusy(true); setError(''); setInfo('');
    handle(await signIn(username, password, remember));
  };

  const handle = (res: SignInResult) => {
    setBusy(false);
    if (res.ok) return;
    if ('challenge' in res) {
      setChallenge(res.challenge);
      setInfo(res.message);
      setCode(''); setRecovery(false);
      setTrust((res.challenge.trust_device_days ?? 0) > 0);
      setCooldown(res.challenge.channel === 'APP' ? 0 : 60);
    } else {
      setError(res.error);
    }
  };

  const google = async (idToken: string) => {
    setBusy(true); setError(''); setInfo('');
    handle(await signInGoogle(idToken, remember));
  };

  const submit2fa = async (e: FormEvent) => {
    e.preventDefault();
    if (!challenge || code.trim().length < 4) { setError('Enter the verification code.'); return; }
    setBusy(true); setError('');
    const res = await complete2fa(challenge.challenge_token, code.trim(), trust, remember, recovery);
    setBusy(false);
    if (!res.ok) {
      if (res.status === 410) { setChallenge(null); setCode(''); }
      setError(res.error || 'Verification failed.');
    }
  };

  /** email: on an app sign-in, "Send code by email instead". */
  const resend = async (email = false) => {
    if (!challenge || (!email && cooldown > 0)) return;
    setBusy(true); setError('');
    const r = await api.resend2fa(challenge.challenge_token, email ? 'EMAIL' : undefined);
    setBusy(false);
    if (r.ok) {
      if (email) setChallenge({ ...challenge, ...(r.data ?? {}), channel: 'EMAIL' });
      setRecovery(false); setCode('');
      setInfo(r.message || 'A new code was sent.'); setCooldown(60);
    } else if (r.status === 410) { setChallenge(null); setError(r.message || 'Code expired. Sign in again.'); }
    else setError(r.message || 'Could not send the code.');
  };

  if (challenge) {
    const app = challenge.channel === 'APP';
    const methods = challenge.methods ?? [];
    const canEmail = app && methods.includes('EMAIL');
    const canRecovery = methods.includes('RECOVERY');
    return (
      <form onSubmit={submit2fa}>
        <a href="#" className="back-link" onClick={(e) => { e.preventDefault(); setChallenge(null); setError(''); }}><ArrowLeft size={14} />Back To Sign In</a>
        <div className="auth-icon">{recovery ? <LifeBuoy /> : app ? <ShieldCheck /> : <Mail />}</div>
        <h1>{recovery ? 'Use A Recovery Code' : app ? 'Enter App Code' : 'Check Your Email'}</h1>
        <p className="sub">
          {recovery ? 'Enter one of your recovery codes. Each code works once.'
            : app ? 'Enter the 6-digit code from your authenticator app.'
            : <>{info || `Enter the code sent to ${challenge.sent_to || 'your email'}.`}{challenge.expires_in_minutes ? ` Expires in ${challenge.expires_in_minutes} min.` : ''}</>}
        </p>
        {!app && challenge.email_sent === false && !error && <div className="alert warn mb"><CircleAlert />The email could not be sent. Try Resend code.</div>}
        {error && <div className="alert bad mb"><CircleAlert />{error}</div>}
        {recovery ? (
          <Field label="Recovery Code">
            <div className="input-wrap"><KeyRound />
              <input className="input mono" autoFocus value={code} onChange={(e) => setCode(e.target.value.trim())} placeholder="xxxx-xxxx" />
            </div>
          </Field>
        ) : (
          <OtpInput value={code} onChange={(v) => { setCode(v); setError(''); }} autoFocus disabled={busy} invalid={!!error} />
        )}
        {(challenge.trust_device_days ?? 0) > 0 && (
          <div className="row">
            <label className="check"><input type="checkbox" checked={trust} onChange={(e) => setTrust(e.target.checked)} />Trust this device for {challenge.trust_device_days} days</label>
          </div>
        )}
        <button className="btn primary" disabled={busy || code.trim().length < (recovery ? 4 : 6)}>{busy && <Spinner />}Verify &amp; Sign In</button>
        <div className="stack" style={{ marginTop: 12, gap: 4, alignItems: 'center' }}>
          {!app && !recovery && (
            <button type="button" className="btn ghost sm" disabled={busy || cooldown > 0} onClick={() => void resend()}>
              {cooldown > 0 ? `Resend code in ${cooldown}s` : 'Resend code'}
            </button>
          )}
          {canEmail && <button type="button" className="btn ghost sm" disabled={busy} onClick={() => void resend(true)}><Mail size={14} />Send code by email instead</button>}
          {canRecovery && (
            <button type="button" className="btn ghost sm" disabled={busy} onClick={() => { setRecovery((v) => !v); setCode(''); setError(''); }}>
              <LifeBuoy size={14} />{recovery ? 'Use the normal code' : 'Use a recovery code'}
            </button>
          )}
        </div>
      </form>
    );
  }

  return (
    <form onSubmit={submit}>
      <h1>Welcome Back</h1>
      <p className="sub">Sign in to the platform console. Super admin access only.</p>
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
      <GoogleButton onToken={(t) => void google(t)} disabled={busy} />
    </form>
  );
}

function Forgot({ onBack }: { onBack: () => void }) {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [second, setSecond] = useState<{ required: boolean; message?: string } | null>(null);   // batch 64
  const [appCode, setAppCode] = useState('');
  const [useRecovery, setUseRecovery] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [errors, setErrors] = useState<Record<string, string[]>>({});

  const go = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true); setError(''); setErrors({});
    if (step === 1) {
      const bad = check(email, R.required, R.email);
      if (bad) { setErrors({ email: [bad] }); setBusy(false); return; }
      const r = await api.sendOtp(email.trim());
      r.ok ? setStep(2) : (setError(r.message), setErrors(r.errors));
    } else if (step === 2) {
      const r = await api.verifyOtp(email.trim(), otp.trim());
      if (r.ok) {
        const ss = (r.data as { second_step?: { required: boolean; message?: string } } | null)?.second_step;
        setSecond(ss?.required ? ss : null); setAppCode(''); setUseRecovery(false); setStep(3);
      } else { setError(r.message); setErrors(r.errors); }
    } else if (step === 3) {
      if (pw !== pw2) { setErrors({ confirm_password: ['Passwords do not match.'] }); setBusy(false); return; }
      if (second?.required && (useRecovery ? appCode.trim().length < 4 : appCode.length !== 6)) {
        setErrors(useRecovery ? { recovery_code: ['Enter a recovery code.'] } : { totp_code: ['Enter the 6-digit security code.'] }); setBusy(false); return;
      }
      const r = await api.forgotPassword(email.trim(), pw, pw2, second?.required ? (useRecovery ? { recovery_code: appCode.trim() } : { totp_code: appCode }) : undefined);
      if (r.ok) setStep(4);
      else if (r.data?.second_step?.required && !second) { setSecond(r.data.second_step); setError(r.message); }
      else if (r.data?.remaining_attempts === 0) { setStep(1); setOtp(''); setAppCode(''); setSecond(null); setError(r.message); }
      else { setError(r.message); setErrors(r.errors); setAppCode(''); }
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
              <div>
                <OtpInput value={otp} onChange={setOtp} autoFocus invalid={!!errors.otp} />
                {errors.otp?.[0] && <div className="field-error" style={{ textAlign: 'center', marginTop: 8 }}>{errors.otp[0]}</div>}
              </div>
            )}
            {step === 3 && (
              <>
                {second?.required && (
                  <div className="second-step">
                    <div className="ok-line"><CircleCheck size={14} />Email code verified</div>
                    <div className="cell-main">{useRecovery ? 'Recovery Code' : 'Security Code'}</div>
                    <div className="cell-sub" style={{ marginBottom: 10 }}>{useRecovery ? 'Enter one of your saved recovery codes. Each works once.' : 'Your account has an extra security step. Enter the 6-digit code from your authenticator app.'}</div>
                    {useRecovery
                      ? <input className="input mono" placeholder="xxxx-xxxx" value={appCode} onChange={(e) => setAppCode(e.target.value.trim())} />
                      : <OtpInput value={appCode} onChange={setAppCode} invalid={!!(errors.totp_code)} />}
                    {(errors.totp_code?.[0] || errors.recovery_code?.[0]) && <div className="field-error" style={{ marginTop: 6 }}>{errors.totp_code?.[0] || errors.recovery_code?.[0]}</div>}
                    <button type="button" className="btn ghost sm" style={{ marginTop: 6 }} onClick={() => { setUseRecovery((v) => !v); setAppCode(''); setErrors({}); }}>
                      <LifeBuoy size={14} />{useRecovery ? 'Use the security code instead' : 'Use a recovery code instead'}
                    </button>
                  </div>
                )}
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
