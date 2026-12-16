/** Organization detail add-ons: status (batch 50), company letters + renumber (batch 51), defaults (batch 52). */
import { useEffect, useState } from 'react';
import { Check, CircleAlert, History, Inbox, ListChecks, ListOrdered, PackagePlus, Pencil, Power, Type } from 'lucide-react';
import { fmtDateTime, fmtNum } from '../core/format';
import { useToast } from '../components/toast';
import { Badge, Card, Field, Modal, Spinner, Switch } from '../components/ui';
import { ORG_STATUS, REQUEST_STATUS, REQUEST_TYPE, orgLetters, orgStatusOf } from '../config/labels';
import * as api from '../services/api';
import type { CodeCheck, DefaultsResult, Organization, OrgStatus, RenumberPreview, SetCodePreview, StatusHistory, StatusRequest } from '../services/models';
import { ReviewModal } from './Organizations';

const cap = (s: string) => (s ? s[0] + s.slice(1).toLowerCase() : s);

// ---------------------------------------------------------------- status
export function StatusCard({ data, error, onChanged }: { data: StatusHistory | null; error: string; onChanged: () => void }) {
  const [req, setReq] = useState<StatusRequest | null>(null);
  if (error) return <Card title="Status" icon={<Power />}><div className="alert bad">{error}</div></Card>;
  if (!data) return null;
  const st = orgStatusOf(data.status);
  const open = data.requests.filter((r) => r.status === 'PENDING');
  return (
    <Card title="Status" icon={<Power />} actions={<Badge tone={st.tone}>{st.label}</Badge>}>
      <div className="stack" style={{ gap: 12 }}>
        {data.reason && <div className="cell-sub">{data.reason}</div>}
        <dl className="dl">
          <div><dt>Active Employees</dt><dd>{fmtNum(data.impact.active_employees)}</dd></div>
          <div><dt>People With Login</dt><dd>{fmtNum(data.impact.people_with_login)}</dd></div>
        </dl>
        {open.map((r) => (
          <button key={r.id} className="alert warn" style={{ border: 0, cursor: 'pointer', textAlign: 'left' }} onClick={() => setReq(r)}>
            <Inbox />Owner asks to {REQUEST_TYPE[r.request_type]?.label.toLowerCase() ?? r.request_type}. Review
          </button>
        ))}
        {data.history.length > 0 && (
          <div className="log-list">
            {data.history.slice(0, 6).map((h) => (
              <div key={h.id}>
                <span className={`dot t-${orgStatusOf(h.to_status).tone}`} />
                <div style={{ minWidth: 0 }}>
                  <div className="cell-main">{cap(h.from_status)} → {cap(h.to_status)}</div>
                  <div className="cell-sub">{h.changed_by_name || 'System'} · {fmtDateTime(h.created_at)}</div>
                  {h.reason && <div className="cell-sub">{h.reason}</div>}
                </div>
              </div>
            ))}
          </div>
        )}
        {data.requests.filter((r) => r.status !== 'PENDING').length > 0 && (
          <div>
            <div className="section-title" style={{ marginBottom: 6 }}><History size={13} /> Past Requests</div>
            <div className="log-list">
              {data.requests.filter((r) => r.status !== 'PENDING').slice(0, 5).map((r) => (
                <div key={r.id} style={{ cursor: 'pointer' }} onClick={() => setReq(r)}>
                  <Badge tone={REQUEST_STATUS[r.status] ?? 'grey'}>{cap(r.status)}</Badge>
                  <div style={{ minWidth: 0 }}><div className="cell-main">{REQUEST_TYPE[r.request_type]?.label}</div><div className="cell-sub">{fmtDateTime(r.created_at)}</div></div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
      <ReviewModal req={req} onClose={() => setReq(null)} onDone={onChanged} />
    </Card>
  );
}

export function StatusModal({ open, onClose, org, impact, onDone }: {
  open: boolean; onClose: () => void; org: Organization; impact?: StatusHistory['impact']; onDone: () => void;
}) {
  const toast = useToast();
  const current = (org.status || 'ACTIVE') as OrgStatus;
  const [to, setTo] = useState<OrgStatus>('SUSPENDED');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  useEffect(() => { if (open) { setTo(current === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE'); setReason(''); setMsg(''); } }, [open, current]);
  const save = async () => {
    if (reason.trim().length < 5) { setMsg('Give a reason (at least 5 characters).'); return; }
    setBusy(true); setMsg('');
    const r = await api.setStatus(org.id, to, reason.trim());
    setBusy(false);
    if (!r.ok) { setMsg(r.errors.reason?.[0] || r.errors.status?.[0] || r.message); return; }
    toast(true, r.message || 'Status changed.');
    onDone(); onClose();
  };
  return (
    <Modal open={open} onClose={onClose} title="Change Status" icon={<Power />} tone={to === 'ACTIVE' ? 'green' : 'red'}
      footer={<><button className="btn" onClick={onClose}>Cancel</button>
        <button className={`btn ${to === 'ACTIVE' ? 'primary' : 'danger'}`} disabled={busy || to === current} onClick={save}>{busy && <Spinner />}Apply Now</button></>}>
      <div className="stack" style={{ gap: 14 }}>
        {msg && <div className="alert bad"><CircleAlert />{msg}</div>}
        <div className="chips">
          {ORG_STATUS.map((s) => (
            <button key={s.id} className={`chip ${to === s.id ? 'on' : ''}`} disabled={s.id === current} onClick={() => setTo(s.id)}>
              {s.label}{s.id === current && <span className="n">Current</span>}
            </button>
          ))}
        </div>
        {to !== 'ACTIVE' && (
          <div className="alert warn"><CircleAlert />
            {impact ? `${fmtNum(impact.people_with_login)} people lose access (the owner can still sign in). ` : ''}
            Open requests of this company are cancelled.
          </div>
        )}
        <Field label="Reason" required hint="Kept in the status history.">
          <textarea className="textarea" rows={3} value={reason} maxLength={2000} onChange={(e) => setReason(e.target.value)} />
        </Field>
      </div>
    </Modal>
  );
}

// ---------------------------------------------------------------- letters + codes
/** Letters box with a live availability check. */
export function LettersInput({ value, onChange, orgId, name, error }: { value: string; onChange: (v: string) => void; orgId?: number; name?: string; error?: string }) {
  const [check, setCheck] = useState<CodeCheck | null>(null);
  useEffect(() => {
    const letters = value.trim();
    if (!letters && !name?.trim()) { setCheck(null); return; }
    let live = true;
    const t = setTimeout(async () => {
      const r = await api.codeCheck(letters ? { letters, ...(orgId ? { organization_id: orgId } : {}) } : { name: name!.trim() });
      if (live && r.ok) setCheck(r.data);
    }, 350);
    return () => { live = false; clearTimeout(t); };
  }, [value, orgId, name]);
  const typed = !!value.trim();
  return (
    <Field label="Company Letters" error={error}
      hint={typed && check ? (check.available
        ? <span style={{ color: 'var(--green)' }}><Check size={12} /> Available</span>
        : <span style={{ color: 'var(--red)' }}>{check.reason}{check.suggestion && <> · <a href="#" onClick={(e) => { e.preventDefault(); onChange(check.suggestion!); }}>Use {check.suggestion}</a></>}</span>)
        : !typed && check?.suggestion ? <>Suggested <a href="#" onClick={(e) => { e.preventDefault(); onChange(check.suggestion!); }}>{check.suggestion}</a> · 2 to 4 letters</> : '2 to 4 letters, used in every code'}>
      <input className={`input mono ${error ? 'err' : ''}`} maxLength={4} value={value} placeholder={check?.suggestion || 'QS'}
        onChange={(e) => onChange(e.target.value.toUpperCase().replace(/[^A-Z]/g, ''))} style={{ textTransform: 'uppercase', letterSpacing: 2 }} />
    </Field>
  );
}

export function CodeCard({ org, onChanged }: { org: Organization; onChanged: () => void }) {
  const [letters, setLetters] = useState(false);
  const [renumber, setRenumber] = useState(false);
  const cur = orgLetters(org);
  return (
    <Card title="Company Code" icon={<Type />}>
      <div className="code-box mb">
        <span className="letters">{cur || '––'}</span>
        <div className="cell-sub">{org.organization_code}<br />Employees get {cur ? `${cur}001, ${cur}002…` : 'codes from these letters'}</div>
      </div>
      <div className="row wrap">
        <button className="btn sm" onClick={() => setLetters(true)}><Pencil />Change Letters</button>
        <button className="btn sm" onClick={() => setRenumber(true)}><ListOrdered />Renumber Employees</button>
      </div>
      <LettersModal open={letters} onClose={() => setLetters(false)} org={org} current={cur} onDone={onChanged} />
      <RenumberModal open={renumber} onClose={() => setRenumber(false)} orgId={org.id} />
    </Card>
  );
}

function LettersModal({ open, onClose, org, current, onDone }: { open: boolean; onClose: () => void; org: Organization; current: string | null; onDone: () => void }) {
  const toast = useToast();
  const [v, setV] = useState('');
  const [preview, setPreview] = useState<SetCodePreview | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  useEffect(() => { if (open) { setV(''); setPreview(null); setMsg(''); } }, [open]);
  useEffect(() => { setPreview(null); }, [v]);
  const go = async (confirm: boolean) => {
    setBusy(true); setMsg('');
    const r = await api.setCode(org.id, v, confirm);
    setBusy(false);
    if (!r.ok) { setMsg(r.errors.letters?.[0] || r.message); return; }
    if (!confirm) { setPreview(r.data); return; }
    toast(true, r.message || 'Letters changed.');
    onDone(); onClose();
  };
  return (
    <Modal open={open} onClose={onClose} title="Change Letters" icon={<Type />}
      footer={<><button className="btn" onClick={onClose}>Cancel</button>
        {preview ? <button className="btn primary" disabled={busy} onClick={() => go(true)}>{busy && <Spinner />}Change To {preview.letters}</button>
          : <button className="btn primary" disabled={busy || v.length < 2} onClick={() => go(false)}>{busy && <Spinner />}Preview</button>}</>}>
      <div className="stack" style={{ gap: 14 }}>
        {msg && <div className="alert bad"><CircleAlert />{msg}</div>}
        <dl className="dl"><div><dt>Current</dt><dd className="mono">{current || '–'}</dd></div><div><dt>Company Code</dt><dd className="mono">{org.organization_code}</dd></div></dl>
        <LettersInput value={v} onChange={setV} orgId={org.id} />
        {preview && (
          <div className="alert info"><CircleAlert />
            <div>
              New company code <b className="mono">{preview.company_code ?? preview.organization_code}</b>.
              {preview.next_employee_code && <> New employees start at <b className="mono">{preview.next_employee_code}</b>.</>}
              {preview.employees_keeping_old_codes > 0 && <> {preview.employees_keeping_old_codes} existing employee(s) keep their codes.</>}
              {preview.warning && <div className="mt-s">{preview.warning}</div>}
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}

function RenumberModal({ open, onClose, orgId }: { open: boolean; onClose: () => void; orgId: number }) {
  const toast = useToast();
  const [data, setData] = useState<RenumberPreview | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  useEffect(() => {
    if (!open) return;
    setData(null); setMsg(''); setBusy(true);
    api.renumberEmployees(orgId).then((r) => { setBusy(false); if (r.ok) setData(r.data); else setMsg(r.message); });
  }, [open, orgId]);
  const apply = async () => {
    setBusy(true); setMsg('');
    const r = await api.renumberEmployees(orgId, true);
    setBusy(false);
    if (!r.ok) { setMsg(r.message); return; }
    toast(true, r.message || 'Employees renumbered.');
    onClose();
  };
  const rows = data?.employees ?? [];
  const changing = rows.filter((e) => e.old_code !== e.new_code).length;
  return (
    <Modal open={open} onClose={onClose} wide title="Renumber Employees" icon={<ListOrdered />} tone="amber"
      footer={<><button className="btn" onClick={onClose}>Cancel</button>
        {data && !msg && <button className="btn danger" disabled={busy || !changing} onClick={apply}>{busy && <Spinner />}Renumber {changing}</button>}</>}>
      <div className="stack" style={{ gap: 14 }}>
        {msg && <div className="alert bad"><CircleAlert />{msg}</div>}
        {busy && !data && <div className="row"><Spinner />Loading preview</div>}
        {data && (rows.length === 0 ? <div className="muted">No employees yet.</div> : (
          <>
            <div className="alert warn"><CircleAlert />Codes follow joining order. The code is also the username, and each employee is told. Not possible after the first finalised payroll.</div>
            <div className="table-wrap" style={{ maxHeight: 360, overflowY: 'auto', border: '1px solid var(--line)', borderRadius: 10 }}>
              <table className="table">
                <thead><tr><th>Employee</th><th>Now</th><th>New</th></tr></thead>
                <tbody>{rows.map((e) => (
                  <tr key={e.id}><td>{e.name}</td><td className="mono muted">{e.old_code || '–'}</td><td className="mono">{e.old_code === e.new_code ? <span className="muted">{e.new_code}</span> : <b>{e.new_code}</b>}</td></tr>
                ))}</tbody>
              </table>
            </div>
          </>
        ))}
      </div>
    </Modal>
  );
}

// ---------------------------------------------------------------- defaults (batch 52)
export function DefaultsCard({ orgId }: { orgId: number }) {
  const [open, setOpen] = useState(false);
  return (
    <Card title="Company Defaults" icon={<PackagePlus />}>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <span className="cell-sub">Adds missing settings and starter lists.</span>
        <button className="btn sm" onClick={() => setOpen(true)}><ListChecks />Apply</button>
      </div>
      <DefaultsModal open={open} onClose={() => setOpen(false)} orgId={orgId} />
    </Card>
  );
}

function DefaultsModal({ open, onClose, orgId }: { open: boolean; onClose: () => void; orgId: number }) {
  const toast = useToast();
  const [starter, setStarter] = useState(false);
  const [data, setData] = useState<DefaultsResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  useEffect(() => {
    if (!open) return;
    let live = true;
    setMsg(''); setBusy(true);
    api.applyDefaults(orgId, starter).then((r) => { if (!live) return; setBusy(false); if (r.ok) setData(r.data); else setMsg(r.message); });
    return () => { live = false; };
  }, [open, orgId, starter]);
  const apply = async () => {
    setBusy(true);
    const r = await api.applyDefaults(orgId, starter, true);
    setBusy(false);
    if (!r.ok) { setMsg(r.message); return; }
    toast(true, r.message || 'Defaults applied.');
    onClose();
  };
  const count = (data?.settings.length ?? 0) + (data?.starter_data?.length ?? 0);
  return (
    <Modal open={open} onClose={onClose} title="Apply Defaults" icon={<PackagePlus />}
      footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn primary" disabled={busy || !count} onClick={apply}>{busy && <Spinner />}{count ? `Add ${count}` : 'Nothing To Add'}</button></>}>
      <div className="stack" style={{ gap: 14 }}>
        {msg && <div className="alert bad"><CircleAlert />{msg}</div>}
        <Switch checked={starter} onChange={setStarter} label="Include starter data (only into empty lists)" />
        {data && (count === 0 ? <div className="alert ok"><Check />Everything is already in place.</div> : (
          <div className="stack" style={{ gap: 10 }}>
            {data.settings.length > 0 && <div><div className="section-title">Settings</div><ul className="cell-sub" style={{ margin: '6px 0 0', paddingLeft: 18 }}>{data.settings.map((s) => <li key={s}>{s}</li>)}</ul></div>}
            {!!data.starter_data?.length && <div><div className="section-title">Starter Data</div><ul className="cell-sub" style={{ margin: '6px 0 0', paddingLeft: 18 }}>{data.starter_data.map((s) => <li key={s}>{s}</li>)}</ul></div>}
          </div>
        ))}
      </div>
    </Modal>
  );
}
