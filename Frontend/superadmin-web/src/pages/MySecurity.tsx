/** My sign-in security (batch 57 + 61): 2-step sign-in, authenticator app, recovery codes, Google, trusted devices. */
import { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  Check, CircleAlert, Copy, Download, KeyRound, Link2Off, Mail, MonitorSmartphone, RefreshCw, ShieldCheck, Smartphone, Trash2,
} from 'lucide-react';
import { ago, fmtDate } from '../core/format';
import { useLoad } from '../core/useLoad';
import { useAuth } from '../core/auth';
import { useToast } from '../components/toast';
import { Badge, Card, Confirm, Empty, Field, Loading, Modal, PageHead, Spinner, Switch } from '../components/ui';
import { GoogleMark } from '../components/GoogleButton';
import * as api from '../services/api';
import { Link } from 'react-router-dom';
import { PasswordCard, SessionsCard } from './Profile';
import type { AppSetup } from '../services/api';

const TIER: Record<string, string> = { SUPER_ADMIN: 'Super admin rule', ADMIN: 'Admin 2-step rule applies to you', EMPLOYEE: 'Employee rule' };
const RULE: Record<string, string> = { REQUIRED: 'Required', OPTIONAL: 'Optional', OFF: 'Off' };

export default function MySecurity({ embedded = false }: { embedded?: boolean }) {
  const s = useLoad(api.mySecurity);
  const { profile } = useAuth();
  const [modal, setModal] = useState<'' | 'twofa' | 'setup' | 'disable' | 'codes' | 'unlink'>('');
  const [codes, setCodes] = useState<string[] | null>(null);
  const [revoke, setRevoke] = useState<number | 'all' | null>(null);
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  if (s.loading && !s.data) return <Loading />;
  if (s.error && !s.data) return <div className="alert bad">{s.error}</div>;
  const d = s.data!;
  const done = () => { setModal(''); s.reload(); };
  const doRevoke = async () => {
    if (revoke == null) return;
    setBusy(true);
    const r = await api.myDeviceRevoke(revoke === 'all' ? { all: true } : { device_id: revoke });
    setBusy(false); setRevoke(null);
    toast(r.ok, r.message || (r.ok ? 'Device forgotten.' : 'Failed.'));
    if (r.ok) s.reload();
  };

  return (
    <>
      {embedded ? <div className="cell-sub mb">{TIER[d.tier] ?? d.tier}. Platform-wide rules are in <Link to="/security">Security Rules</Link>.</div> : <PageHead icon={<ShieldCheck />} title="My Security" sub={TIER[d.tier] ?? d.tier} />}
      {d.password_change_required && <div className="alert warn mb"><CircleAlert />Your password must be changed. Use Change Password on this page.</div>}
      <div className="split">
        <div className="stack">
          <Card title="2-Step Sign-In" icon={<ShieldCheck />} actions={<Badge tone={d.two_factor_on ? 'green' : 'grey'}>{d.two_factor_on ? 'On' : 'Off'}</Badge>}>
            <div className="stack" style={{ gap: 12 }}>
              <dl className="dl">
                <div><dt>Rule</dt><dd>{RULE[d.two_factor_rule] ?? d.two_factor_rule}</dd></div>
                <div><dt>Code From</dt><dd>{d.method === 'APP' ? 'Authenticator App' : 'Email'}</dd></div>
              </dl>
              {d.can_choose && (
                <button className="btn sm" style={{ alignSelf: 'flex-start' }} onClick={() => setModal('twofa')}>
                  <ShieldCheck />{d.my_choice ? 'Turn Off 2-Step Sign-In' : 'Turn On 2-Step Sign-In'}
                </button>
              )}
            </div>
          </Card>

          <Card title="Authenticator App" icon={<Smartphone />} actions={d.app_configured ? <Badge tone="green">Set Up</Badge> : <Badge tone="grey">Not Set Up</Badge>}>
            {!d.app_allowed ? <div className="muted">The authenticator app is not allowed for your login.</div> : d.app_configured ? (
              <div className="stack" style={{ gap: 12 }}>
                <dl className="dl">
                  <div><dt>Since</dt><dd>{fmtDate(d.app_since)}</dd></div>
                  <div><dt>Recovery Codes Left</dt><dd>{d.recovery_codes_left}{d.recovery_codes_left <= 2 && <Badge tone="amber">Low</Badge>}</dd></div>
                </dl>
                <div className="row wrap">
                  <button className="btn sm" onClick={() => setModal('codes')}><RefreshCw />New Recovery Codes</button>
                  <button className="btn sm danger" onClick={() => setModal('disable')}><Trash2 />Turn Off</button>
                </div>
              </div>
            ) : (
              <div className="stack" style={{ gap: 12 }}>
                <div className="cell-sub">Use Google Authenticator, Microsoft Authenticator or similar instead of email codes.</div>
                <button className="btn primary sm" style={{ alignSelf: 'flex-start' }} onClick={() => setModal('setup')}><Smartphone />Set Up</button>
              </div>
            )}
          </Card>

          <Card title="Trusted Devices" icon={<MonitorSmartphone />} body={false}
            actions={d.trusted_devices.length > 1 && <button className="btn sm" onClick={() => setRevoke('all')}>Forget All</button>}>
            {d.trusted_devices.length === 0 ? <Empty icon={<MonitorSmartphone />} title="No Trusted Devices" /> : (
              <div className="table-wrap">
                <table className="table">
                  <thead><tr><th>Device</th><th>Last Used</th><th>Expires</th><th /></tr></thead>
                  <tbody>{d.trusted_devices.map((t) => (
                    <tr key={t.id}>
                      <td><div className="cell-main clip" style={{ maxWidth: 320 }}>{t.user_agent || 'Unknown device'}</div><div className="cell-sub">{t.ip || ''}</div></td>
                      <td className="nowrap muted">{ago(t.last_used_at ?? t.created_at)}</td>
                      <td className="nowrap muted">{fmtDate(t.expires_at)}</td>
                      <td className="act"><button className="icon-btn" title="Forget" onClick={() => setRevoke(t.id)}><Trash2 /></button></td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
            )}
          </Card>
        </div>

        <div className="stack">
          <PasswordCard />
        <Card title="Google" icon={<GoogleMark />} actions={d.google_linked ? <Badge tone="green">Linked</Badge> : <Badge tone="grey">Not Linked</Badge>}>
          {!d.google_available ? <div className="muted">Google sign-in is not available.</div> : d.google_linked ? (
            <div className="stack" style={{ gap: 12 }}>
              <div className="cell-sub">You can use "Continue with Google" on the sign-in page.</div>
              {d.has_password
                ? <button className="btn sm" style={{ alignSelf: 'flex-start' }} onClick={() => setModal('unlink')}><Link2Off />Remove Google</button>
                : <div className="alert info"><CircleAlert />Set a password first (Forgot Password on the sign-in page), then you can remove Google.</div>}
            </div>
          ) : (
            <div className="stack" style={{ gap: 8 }}>
              <div className="cell-sub">Not connected. To connect, sign out and use "Continue with Google" once with the Google account
                that has your login email ({profile?.email || 'your email'}). It connects itself.</div>
              <div className="cell-sub">If you changed your login email, Google was disconnected for safety. Connect it again the same way.</div>
            </div>
          )}
        </Card>
          <SessionsCard />
        </div>
      </div>

      <TwoFaModal open={modal === 'twofa'} enable={!d.my_choice} needPassword={d.has_password} onClose={() => setModal('')} onDone={done} />
      <SetupModal open={modal === 'setup'} needPassword={d.has_password} onClose={() => setModal('')} onCodes={(c) => { setCodes(c); done(); }} />
      <DisableModal open={modal === 'disable'} needPassword={d.has_password} onClose={() => setModal('')} onDone={done} />
      <PasswordModal open={modal === 'codes'} needPassword={d.has_password} title="New Recovery Codes" icon={<RefreshCw />}
        text="Your old recovery codes stop working." label="Create Codes"
        run={(p) => api.newRecoveryCodes(p)} onClose={() => setModal('')} onDone={(data) => { setCodes((data as { recovery_codes: string[] }).recovery_codes); done(); }} />
      <PasswordModal open={modal === 'unlink'} needPassword title="Remove Google" icon={<Link2Off />} text="You will sign in with your username and password only."
        label="Remove" run={(p) => api.googleUnlink(p ?? '')} onClose={() => setModal('')} onDone={done} />
      <CodesModal codes={codes} onClose={() => setCodes(null)} />
      <Confirm open={revoke != null} onClose={() => setRevoke(null)} onConfirm={doRevoke} busy={busy} icon={<Trash2 />}
        title={revoke === 'all' ? 'Forget All Devices?' : 'Forget This Device?'} text="A code is asked again on the next sign-in there." confirmLabel="Forget" />
    </>
  );
}

function PwField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return <Field label="Your Password"><input className="input" type="password" autoComplete="current-password" autoFocus value={value} onChange={(e) => onChange(e.target.value)} /></Field>;
}

function TwoFaModal({ open, enable, needPassword, onClose, onDone }: { open: boolean; enable: boolean; needPassword: boolean; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [pw, setPw] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const close = () => { setPw(''); setMsg(''); onClose(); };
  const go = async () => {
    setBusy(true); setMsg('');
    const r = await api.myTwoFactor(enable, pw || undefined);
    setBusy(false);
    if (!r.ok) { setMsg(r.errors.password?.[0] || r.message); return; }
    toast(true, r.message || 'Saved.'); setPw(''); onDone();
  };
  return (
    <Modal open={open} onClose={close} title={enable ? 'Turn On 2-Step Sign-In' : 'Turn Off 2-Step Sign-In'} icon={<ShieldCheck />}
      footer={<><button className="btn" onClick={close}>Cancel</button><button className={`btn ${enable ? 'primary' : 'danger'}`} disabled={busy || (needPassword && !pw)} onClick={go}>{busy && <Spinner />}{enable ? 'Turn On' : 'Turn Off'}</button></>}>
      <div className="stack" style={{ gap: 14 }}>
        {msg && <div className="alert bad"><CircleAlert />{msg}</div>}
        {needPassword && <PwField value={pw} onChange={setPw} />}
      </div>
    </Modal>
  );
}

function SetupModal({ open, needPassword, onClose, onCodes }: { open: boolean; needPassword: boolean; onClose: () => void; onCodes: (c: string[]) => void }) {
  const [pw, setPw] = useState('');
  const [setup, setSetup] = useState<AppSetup | null>(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const close = () => { setPw(''); setSetup(null); setCode(''); setMsg(''); onClose(); };
  const start = async () => {
    setBusy(true); setMsg('');
    const r = await api.appSetup(pw || undefined);
    setBusy(false);
    if (!r.ok || !r.data) { setMsg(r.errors.password?.[0] || r.message); return; }
    setSetup(r.data);
  };
  const confirm = async () => {
    setBusy(true); setMsg('');
    const r = await api.appConfirm(code);
    setBusy(false);
    if (!r.ok || !r.data) { setMsg(r.errors.code?.[0] || r.message); return; }
    const c = r.data.recovery_codes;
    close(); onCodes(c);
  };
  return (
    <Modal open={open} onClose={close} title="Set Up Authenticator App" icon={<Smartphone />}
      footer={<><button className="btn" onClick={close}>Cancel</button>
        {setup ? <button className="btn primary" disabled={busy || code.length !== 6} onClick={confirm}>{busy && <Spinner />}Confirm</button>
          : <button className="btn primary" disabled={busy || (needPassword && !pw)} onClick={start}>{busy && <Spinner />}Continue</button>}</>}>
      <div className="stack" style={{ gap: 14 }}>
        {msg && <div className="alert bad"><CircleAlert />{msg}</div>}
        {!setup ? (needPassword ? <PwField value={pw} onChange={setPw} /> : <div className="muted">Continue to get the QR code.</div>) : (
          <>
            <div className="qr-box">
              <QRCodeSVG value={setup.otpauth_uri} size={168} />
              <div className="stack" style={{ gap: 6, flex: 1, minWidth: 180 }}>
                <div className="cell-main">Scan with your authenticator app</div>
                <div className="cell-sub">Or type this key by hand:</div>
                <div className="mono" style={{ wordBreak: 'break-all' }}>{setup.secret}</div>
                {setup.expires_in_minutes && <div className="cell-sub">Finish within {setup.expires_in_minutes} minutes.</div>}
              </div>
            </div>
            <Field label="6-Digit Code From The App">
              <input className="input" inputMode="numeric" maxLength={6} autoFocus value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} />
            </Field>
          </>
        )}
      </div>
    </Modal>
  );
}

function DisableModal({ open, needPassword, onClose, onDone }: { open: boolean; needPassword: boolean; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [pw, setPw] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const close = () => { setPw(''); setCode(''); setMsg(''); onClose(); };
  const go = async () => {
    setBusy(true); setMsg('');
    const r = await api.appDisable(pw || undefined, code.trim());
    setBusy(false);
    if (!r.ok) { setMsg(r.errors.password?.[0] || r.errors.code?.[0] || r.message); return; }
    toast(true, r.message || 'Authenticator app turned off.'); setPw(''); setCode(''); onDone();
  };
  return (
    <Modal open={open} onClose={close} title="Turn Off Authenticator App" icon={<Trash2 />} tone="red"
      footer={<><button className="btn" onClick={close}>Cancel</button><button className="btn danger" disabled={busy || !code.trim() || (needPassword && !pw)} onClick={go}>{busy && <Spinner />}Turn Off</button></>}>
      <div className="stack" style={{ gap: 14 }}>
        {msg && <div className="alert bad"><CircleAlert />{msg}</div>}
        <div className="cell-sub"><Mail size={13} /> Sign-in codes go back to email.</div>
        {needPassword && <PwField value={pw} onChange={setPw} />}
        <Field label="App Code Or Recovery Code"><input className="input mono" value={code} onChange={(e) => setCode(e.target.value)} /></Field>
      </div>
    </Modal>
  );
}

function PasswordModal({ open, needPassword, title, icon, text, label, run, onClose, onDone }: {
  open: boolean; needPassword: boolean; title: string; icon: JSX.Element; text: string; label: string;
  run: (pw?: string) => Promise<{ ok: boolean; message: string; data: unknown; errors: Record<string, string[]> }>; onClose: () => void; onDone: (data: unknown) => void;
}) {
  const toast = useToast();
  const [pw, setPw] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const close = () => { setPw(''); setMsg(''); onClose(); };
  const go = async () => {
    setBusy(true); setMsg('');
    const r = await run(pw || undefined);
    setBusy(false);
    if (!r.ok) { setMsg(r.errors.password?.[0] || r.message); return; }
    toast(true, r.message || 'Done.'); setPw(''); setMsg(''); onDone(r.data);
  };
  return (
    <Modal open={open} onClose={close} title={title} icon={icon}
      footer={<><button className="btn" onClick={close}>Cancel</button><button className="btn primary" disabled={busy || (needPassword && !pw)} onClick={go}>{busy && <Spinner />}{label}</button></>}>
      <div className="stack" style={{ gap: 14 }}>
        {msg && <div className="alert bad"><CircleAlert />{msg}</div>}
        <div className="cell-sub">{text}</div>
        {needPassword && <PwField value={pw} onChange={setPw} />}
      </div>
    </Modal>
  );
}

/** Shown once: copy, download, then "I saved them". */
function CodesModal({ codes, onClose }: { codes: string[] | null; onClose: () => void }) {
  const toast = useToast();
  const [saved, setSaved] = useState(false);
  if (!codes) return null;
  const text = codes.join('\n');
  const copy = async () => { try { await navigator.clipboard.writeText(text); toast(true, 'Copied.'); } catch { toast(false, 'Could not copy.'); } };
  const download = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([`My Office HRMS recovery codes\n\n${text}\n`], { type: 'text/plain' }));
    a.download = 'recovery-codes.txt'; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
  const close = () => { setSaved(false); onClose(); };
  return (
    <Modal open onClose={() => saved && close()} title="Your Recovery Codes" icon={<KeyRound />} tone="amber"
      footer={<button className="btn primary" disabled={!saved} onClick={close}><Check />Done</button>}>
      <div className="stack" style={{ gap: 14 }}>
        <div className="alert warn"><CircleAlert />Shown only now. Each code signs you in once if you lose your phone.</div>
        <div className="codes">{codes.map((c) => <span key={c}>{c}</span>)}</div>
        <div className="row"><button className="btn sm" onClick={copy}><Copy />Copy</button><button className="btn sm" onClick={download}><Download />Download</button></div>
        <Switch checked={saved} onChange={setSaved} label="I saved them" />
      </div>
    </Modal>
  );
}
