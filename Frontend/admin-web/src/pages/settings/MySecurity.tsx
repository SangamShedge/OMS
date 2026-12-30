import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { Check, Copy, Download, KeyRound, Laptop, LifeBuoy, Mail, RefreshCw, ShieldCheck, Smartphone, Trash2 } from 'lucide-react';
import { PageHeader, Card, Banner } from '../../components/Page';
import { Async } from '../../components/EmptyState';
import { Modal } from '../../components/Modal';
import { TextField, Toggle } from '../../components/Field';
import { ToneBadge } from '../../components/Badge';
import { useToast } from '../../components/Toast';
import { useConfirm } from '../../components/ConfirmDialog';
import { useApi } from '../../core/useApi';
import { fieldErrors, explain } from '../../core/helpers';
import { fmtDate, fmtDateTime } from '../../core/format';
import type { ApiResult, FieldErrors } from '../../models/common';
import * as accounts from '../../services/accounts';
import type { AppSetup, MySecurity as Sec } from '../../services/accounts';
import './security.css';

const RULE_TEXT: Record<string, string> = { OFF: 'Off for you', OPTIONAL: 'Your choice', REQUIRED: 'Required by your company' };

/**
 * My sign-in security (batch 57 + 61): 2-step sign-in, authenticator app + recovery codes, Google account,
 * trusted devices. Everything here is about the signed-in person's own login.
 */
export default function MySecurity() {
  const q = useApi(() => accounts.mySecurity(), []);
  const s = q.data;
  return (
    <div className="page stack my-security">
      <PageHeader title="My security & 2FA" subtitle="How you sign in: two-factor authentication (2FA), your authenticator app, Google and the devices you trust." />
      <Async loading={q.loading} error={q.error} hasData={!!s} onRetry={q.retry}>
        {s && <>
          {s.password_change_required && <Banner kind="warn">Your password has expired. <Link to="/change-password">Set a new password</Link> to keep signing in.</Banner>}
          {!s.has_password && <Banner kind="info">You signed up with Google and have no password yet. To add one, sign out and use “Forgot password?” on the sign-in page.</Banner>}
          <TwoStepCard s={s} reload={q.reload} />
          {(s.app_allowed || s.app_configured) && <AppCard s={s} reload={q.reload} />}
          {(s.google_available || s.google_linked) && <GoogleCard s={s} reload={q.reload} />}
          <DevicesCard s={s} reload={q.reload} />
        </>}
      </Async>
    </div>
  );
}

// ---------------------------------------------------------------- 2-step sign-in
function TwoStepCard({ s, reload }: { s: Sec; reload: () => void }) {
  const [ask, setAsk] = useState<boolean | null>(null);
  const tierNote = s.tier === 'ADMIN' ? 'The admin 2FA rule applies to you.' : s.tier === 'SUPER_ADMIN' ? 'The platform rule applies to you.' : 'The employee 2FA rule applies to you.';
  return (
    <Card className="sec-card">
      <div className="sec-head">
        <span className="sec-ico"><ShieldCheck size={18} /></span>
        <div className="sec-title"><h3>Two-factor authentication (2FA)</h3><p className="small muted">After your password, a 2FA code proves it is really you. {tierNote}</p></div>
        {s.two_factor_on ? <ToneBadge tone="good">On</ToneBadge> : <ToneBadge tone="neutral">Off</ToneBadge>}
      </div>
      <dl className="sec-facts">
        <div><dt>Company rule</dt><dd>{RULE_TEXT[s.two_factor_rule] ?? s.two_factor_rule}</dd></div>
        <div><dt>Codes come from</dt><dd>{s.method === 'APP' ? <><Smartphone size={14} /> Authenticator app</> : <><Mail size={14} /> Email</>}</dd></div>
        {s.trust_device_days > 0 && <div><dt>Trusted devices</dt><dd>No code for {s.trust_device_days} days when you tick “Trust this device”</dd></div>}
      </dl>
      {s.can_choose && s.app_configured && s.method === 'APP' && (
        <p className="small muted">Codes are asked because your authenticator app is set up. Turn off the app below to stop them.</p>
      )}
      {s.can_choose && !(s.app_configured && s.method === 'APP') && (
        <Toggle label="Ask me for a code when I sign in" hint="Your company lets you decide. We ask for your password to change this."
          checked={s.my_choice} onChange={(v) => setAsk(v)} />
      )}
      {ask !== null && (
        <PasswordDialog title={ask ? 'Turn on 2FA' : 'Turn off 2FA'} needPassword={s.has_password}
          confirmText={ask ? 'Turn on' : 'Turn off'} danger={!ask}
          onClose={() => setAsk(null)} run={(pw) => accounts.myTwoFactor(ask, pw)} done={() => { setAsk(null); reload(); }} />
      )}
    </Card>
  );
}

// ---------------------------------------------------------------- authenticator app
function AppCard({ s, reload }: { s: Sec; reload: () => void }) {
  const [setup, setSetup] = useState(false);
  const [off, setOff] = useState(false);
  const [renew, setRenew] = useState(false);
  const [codes, setCodes] = useState<string[] | null>(null);
  return (
    <Card className="sec-card">
      <div className="sec-head">
        <span className="sec-ico"><Smartphone size={18} /></span>
        <div className="sec-title"><h3>Authenticator app</h3><p className="small muted">Get sign-in codes from Google Authenticator, Microsoft Authenticator or any similar app, even without internet.</p></div>
        {s.app_configured ? <ToneBadge tone="good">Set up</ToneBadge> : <ToneBadge tone="neutral">Not set up</ToneBadge>}
      </div>
      {s.app_configured ? <>
        <dl className="sec-facts">
          {s.app_since && <div><dt>Set up on</dt><dd>{fmtDate(s.app_since)}</dd></div>}
          <div><dt>Recovery codes left</dt><dd>{s.recovery_codes_left}{s.recovery_codes_left <= 2 && <span className="sec-warn"> · make new ones soon</span>}</dd></div>
        </dl>
        <div className="row sec-actions">
          <button className="btn" onClick={() => setRenew(true)}><RefreshCw size={15} /> New recovery codes</button>
          <button className="btn btn-danger-soft" onClick={() => setOff(true)}><Trash2 size={15} /> Turn off</button>
        </div>
        {!s.email_allowed && <p className="small muted">Your company does not allow email codes, so you cannot turn the app off without an admin resetting it.</p>}
      </> : (
        s.app_allowed
          ? <div className="row sec-actions"><button className="btn btn-primary" onClick={() => setSetup(true)}><Smartphone size={15} /> Set up the app</button></div>
          : <p className="small muted">Your company does not allow authenticator apps. Codes come by email.</p>
      )}
      {setup && <AppSetupDialog needPassword={s.has_password} onClose={() => setSetup(false)} done={(c) => { setSetup(false); setCodes(c); reload(); }} />}
      {renew && (
        <PasswordDialog title="Make new recovery codes" needPassword={s.has_password} confirmText="Make new codes"
          message="Your old recovery codes stop working as soon as the new ones are made."
          onClose={() => setRenew(false)} run={(pw) => accounts.newRecoveryCodes(pw)}
          done={(r) => { setRenew(false); setCodes((r as { recovery_codes?: string[] } | null)?.recovery_codes ?? null); reload(); }} />
      )}
      {off && (
        <PasswordDialog title="Turn off the authenticator app" needPassword={s.has_password} confirmText="Turn off" danger withCode
          message="Your sign-in codes will come by email again. Enter a code from the app, or one of your recovery codes."
          onClose={() => setOff(false)} run={(pw, code) => accounts.appDisable(pw, code ?? '')} done={() => { setOff(false); reload(); }} />
      )}
      {codes && <RecoveryCodesDialog codes={codes} onClose={() => setCodes(null)} />}
    </Card>
  );
}

/** Password (if any) -> QR + secret -> 6-digit code -> recovery codes (shown by the parent). */
function AppSetupDialog({ needPassword, onClose, done }: { needPassword: boolean; onClose: () => void; done: (codes: string[]) => void }) {
  const [step, setStep] = useState<'password' | 'scan'>(needPassword ? 'password' : 'scan');
  const [pw, setPw] = useState('');
  const [info, setInfo] = useState<AppSetup | null>(null);
  const [code, setCode] = useState('');
  const [errs, setErrs] = useState<FieldErrors>({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  async function start(password: string) {
    setBusy(true); setError(''); setErrs({});
    const r = await accounts.appSetup(password);
    setBusy(false);
    if (!r.ok || !r.data) { setErrs(fieldErrors(r)); if (!fieldErrors(r).password) setError(explain(r)); return; }
    setInfo(r.data); setStep('scan');
  }
  // no password on this login (Google sign-up): start straight away
  useEffect(() => { if (!needPassword) void start(''); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function confirm() {
    if (!/^\d{6}$/.test(code.trim())) { setErrs({ code: 'Enter the 6-digit code shown in the app.' }); return; }
    setBusy(true); setError(''); setErrs({});
    const r = await accounts.appConfirm(code.trim());
    setBusy(false);
    if (!r.ok || !r.data) { const f = fieldErrors(r); setErrs(f); if (!f.code) setError(explain(r)); return; }
    done(r.data.recovery_codes);
  }
  const secret = info?.secret ?? '';
  return (
    <Modal open title="Set up an authenticator app" onClose={onClose} width={520}
      footer={<>
        <button className="btn" onClick={onClose}>Cancel</button>
        {step === 'password'
          ? <button className="btn btn-primary" disabled={busy || !pw} onClick={() => void start(pw)}>{busy ? 'Checking…' : 'Continue'}</button>
          : <button className="btn btn-primary" disabled={busy || !info || code.trim().length !== 6} onClick={() => void confirm()}>{busy ? 'Checking…' : 'Turn on'}</button>}
      </>}>
      <div className="stack">
        {error && <Banner kind="error">{error}</Banner>}
        {step === 'password' ? <>
          <p className="muted">Enter your password to start. Nothing changes until you confirm the code from the app.</p>
          <TextField label="Your password" type="password" value={pw} onChange={setPw} error={errs.password} autoComplete="current-password" onEnter={() => void start(pw)} />
        </> : !info ? <p className="muted">{busy ? 'Preparing…' : 'Could not start the setup.'}</p> : <>
          <ol className="sec-steps">
            <li>Open your authenticator app and add an account (usually the <b>+</b> button).</li>
            <li>Scan this QR code. If you cannot scan, type the key below instead.</li>
          </ol>
          <div className="sec-qr"><QRCodeSVG value={info.otpauth_uri} size={184} marginSize={2} title="QR code for your authenticator app" /></div>
          <div className="sec-secret">
            <code aria-label="Setup key">{secret.replace(/(.{4})/g, '$1 ').trim()}</code>
            <button type="button" className="btn btn-sm" onClick={() => { void navigator.clipboard?.writeText(secret); setCopied(true); window.setTimeout(() => setCopied(false), 1800); }}>
              {copied ? <><Check size={14} /> Copied</> : <><Copy size={14} /> Copy key</>}
            </button>
          </div>
          {(info.issuer || info.account) && <p className="small muted">It will show as {[info.issuer, info.account].filter(Boolean).join(' · ')}.{info.expires_in_minutes ? ` Finish within ${info.expires_in_minutes} minutes.` : ''}</p>}
          <TextField label="3. Enter the 6-digit code from the app" kind="digits" maxLength={6} value={code} onChange={setCode} error={errs.code}
            placeholder="123456" autoComplete="one-time-code" onEnter={() => void confirm()} />
        </>}
      </div>
    </Modal>
  );
}

/** Shown once after setup or "New recovery codes": copy, download, "I saved them". */
function RecoveryCodesDialog({ codes, onClose }: { codes: string[]; onClose: () => void }) {
  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState(false);
  const text = codes.join('\n');
  function download() {
    const blob = new Blob([`My Office HRMS recovery codes\nEach code works once. Keep them somewhere safe.\nMade ${new Date().toLocaleString()}\n\n${text}\n`], { type: 'text/plain' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'my-office-recovery-codes.txt'; a.click();
    window.setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    setSaved(true);
  }
  return (
    <Modal guard open title="Save your recovery codes" onClose={() => { if (saved) onClose(); }} closeOnOverlay={false} width={500}
      footer={<button className="btn btn-primary" disabled={!saved} onClick={onClose}><Check size={15} /> I saved them</button>}>
      <div className="stack">
        <Banner kind="warn">These codes are shown only now. If you lose your phone, each code lets you sign in once.</Banner>
        <ul className="sec-codes">{codes.map((c) => <li key={c}><code>{c}</code></li>)}</ul>
        <div className="row">
          <button className="btn" onClick={() => { void navigator.clipboard?.writeText(text); setCopied(true); setSaved(true); }}>{copied ? <><Check size={15} /> Copied</> : <><Copy size={15} /> Copy all</>}</button>
          <button className="btn" onClick={download}><Download size={15} /> Download</button>
          {!saved && <label className="small muted sec-saved"><input type="checkbox" checked={saved} onChange={(e) => setSaved(e.target.checked)} /> I wrote them down</label>}
        </div>
      </div>
    </Modal>
  );
}

// ---------------------------------------------------------------- Google
function GoogleCard({ s, reload }: { s: Sec; reload: () => void }) {
  const [remove, setRemove] = useState(false);
  return (
    <Card className="sec-card">
      <div className="sec-head">
        <span className="sec-ico sec-ico-google" aria-hidden="true">G</span>
        <div className="sec-title"><h3>Google</h3><p className="small muted">{s.google_linked ? 'You can sign in with “Continue with Google”. Only this Google account works for your login.' : 'Use “Continue with Google” on the sign-in page. The first time links your Google account (it must use your login email).'}</p></div>
        {s.google_linked ? <ToneBadge tone="good">Linked</ToneBadge> : <ToneBadge tone="neutral">Not linked</ToneBadge>}
      </div>
      {s.google_linked && (
        s.has_password
          ? <div className="row sec-actions"><button className="btn btn-danger-soft" onClick={() => setRemove(true)}><Trash2 size={15} /> Remove Google sign-in</button></div>
          : <p className="small muted">Set a password first (sign out, then “Forgot password?”), then you can remove Google sign-in.</p>
      )}
      {!s.google_available && s.google_linked && <p className="small muted">Google sign-in is currently switched off, so use your password.</p>}
      {remove && (
        <PasswordDialog title="Remove Google sign-in" needPassword confirmText="Remove" danger
          message="You will sign in with your password. Using “Continue with Google” again links it again."
          onClose={() => setRemove(false)} run={(pw) => accounts.googleUnlink(pw)} done={() => { setRemove(false); reload(); }} />
      )}
    </Card>
  );
}

// ---------------------------------------------------------------- trusted devices
function DevicesCard({ s, reload }: { s: Sec; reload: () => void }) {
  const toast = useToast(); const confirm = useConfirm();
  const [busy, setBusy] = useState<number | 'all' | null>(null);
  async function forget(id: number | 'all') {
    if (id === 'all' && !(await confirm({ title: 'Forget all devices', message: 'Every trusted device will be asked for a code at the next sign-in.', confirmText: 'Forget all' }))) return;
    setBusy(id); const r = await accounts.revokeDevice(id); setBusy(null); toast.result(r); if (r.ok) reload();
  }
  const list = s.trusted_devices ?? [];
  return (
    <Card className="sec-card">
      <div className="sec-head">
        <span className="sec-ico"><Laptop size={18} /></span>
        <div className="sec-title"><h3>Trusted devices</h3><p className="small muted">Browsers and phones where you ticked “Trust this device”. They skip the code until they expire.</p></div>
        {list.length > 1 && <button className="btn btn-sm" disabled={busy !== null} onClick={() => void forget('all')}>Forget all</button>}
      </div>
      {list.length === 0 ? <p className="small muted">No trusted devices.</p> : (
        <ul className="sec-devices">{list.map((d) => (
          <li key={d.id}>
            <div><b>{deviceName(d.user_agent)}</b><div className="small muted">{[d.ip, d.last_used_at ? `last used ${fmtDateTime(d.last_used_at)}` : `added ${fmtDateTime(d.created_at)}`, `until ${fmtDate(d.expires_at)}`].filter(Boolean).join(' · ')}</div></div>
            <button className="btn btn-sm" disabled={busy !== null} onClick={() => void forget(d.id)}>{busy === d.id ? 'Forgetting…' : 'Forget'}</button>
          </li>
        ))}</ul>
      )}
    </Card>
  );
}

function deviceName(ua: string | null) {
  if (!ua) return 'Unknown device';
  const browser = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : /Dart|okhttp|Flutter/i.test(ua) ? 'Mobile app' : 'Browser';
  const os = /Windows/.test(ua) ? 'Windows' : /Android/.test(ua) ? 'Android' : /iPhone|iPad|iOS/.test(ua) ? 'iPhone / iPad' : /Mac OS X|Macintosh/.test(ua) ? 'Mac' : /Linux/.test(ua) ? 'Linux' : '';
  return os ? `${browser} on ${os}` : browser;
}

// ---------------------------------------------------------------- shared: confirm with password (and code)
function PasswordDialog({ title, message, needPassword, withCode, confirmText, danger, onClose, run, done }: {
  title: string; message?: string; needPassword: boolean; withCode?: boolean; confirmText: string; danger?: boolean;
  onClose: () => void; run: (password: string, code?: string) => Promise<ApiResult<unknown>>;
  done: (data: unknown) => void;
}) {
  const toast = useToast();
  const [pw, setPw] = useState(''); const [code, setCode] = useState('');
  const [errs, setErrs] = useState<FieldErrors>({}); const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  const ready = (!needPassword || pw.length > 0) && (!withCode || code.trim().length >= 6);
  async function go() {
    if (!ready || busy) return;
    setBusy(true); setError(''); setErrs({});
    const r = await run(needPassword ? pw : '', withCode ? code.trim().replace(/\s+/g, '') : undefined);
    setBusy(false);
    if (!r.ok) { const f = fieldErrors(r); setErrs(f); if (!f.password && !f.code) setError(r.message || 'That did not work.'); return; }
    toast.ok(r.message || 'Done.'); done(r.data);
  }
  return (
    <Modal open title={title} onClose={onClose} width={460}
      footer={<><button className="btn" onClick={onClose}>Cancel</button><button className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`} disabled={!ready || busy} onClick={() => void go()}>{busy ? 'Please wait…' : confirmText}</button></>}>
      <div className="stack">
        {message && <p className="muted">{message}</p>}
        {error && <Banner kind="error">{error}</Banner>}
        {needPassword && <TextField label="Your password" type="password" value={pw} onChange={setPw} error={errs.password} autoComplete="current-password" onEnter={() => void go()} />}
        {withCode && <TextField label="Code from the app, or a recovery code" kind="no-space" maxLength={24} value={code} onChange={setCode} error={errs.code}
          left={<KeyRound size={16} />} autoComplete="one-time-code" onEnter={() => void go()} />}
        {!needPassword && !withCode && <p className="small muted"><LifeBuoy size={13} style={{ verticalAlign: -2 }} /> Your login has no password, so none is asked.</p>}
      </div>
    </Modal>
  );
}
