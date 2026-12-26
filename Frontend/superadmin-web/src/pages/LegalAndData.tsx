import { useState } from 'react';
import { CircleAlert, Download, FileText, Plus, ShieldCheck, Trash2, Users } from 'lucide-react';
import { fmtDate } from '../core/format';
import { saveBlob } from '../core/http';
import { useLoad } from '../core/useLoad';
import { useToast } from '../components/toast';
import { Badge, Card, Empty, Field, InfoTip, Loading, Modal, PageHead, Spinner, Switch, Pager, usePaged } from '../components/ui';
import * as api from '../services/api';
import { checkAll, rules as R } from '../core/validate';

type AnyObj = Record<string, any>;

export default function LegalAndData() {
  const [tab, setTab] = useState<'legal' | 'signups' | 'exports' | 'deletion'>('legal');
  return (
    <>
      <PageHead icon={<ShieldCheck />} title="Legal, Sign-ups & Data Rights" sub="Terms / Privacy versions, self-service sign-ups, data exports, and DPDP data deletion." />
      <div className="chips mb">
        <button className={`chip ${tab === 'legal' ? 'on' : ''}`} onClick={() => setTab('legal')}>Legal Documents</button>
        <button className={`chip ${tab === 'signups' ? 'on' : ''}`} onClick={() => setTab('signups')}>Sign-ups</button>
        <button className={`chip ${tab === 'exports' ? 'on' : ''}`} onClick={() => setTab('exports')}>Data Exports</button>
        <button className={`chip ${tab === 'deletion' ? 'on' : ''}`} onClick={() => setTab('deletion')}>Data Deletion</button>
      </div>
      {tab === 'legal' ? <LegalTab /> : tab === 'signups' ? <SignupsTab /> : tab === 'exports' ? <ExportsTab /> : <DeletionTab />}
    </>
  );
}

const KINDS: { id: string; label: string; audience: 'OWNER' | 'ADMINS' | 'ALL' }[] = [
  { id: 'TERMS', label: 'Company Terms', audience: 'OWNER' },
  { id: 'BILLING', label: 'Billing Terms', audience: 'OWNER' },
  { id: 'DPA', label: 'Data Processing Agreement', audience: 'OWNER' },
  { id: 'PRIVACY', label: 'Privacy Policy', audience: 'ALL' },
  { id: 'USER_TERMS', label: 'User Terms (every login)', audience: 'ALL' },
  { id: 'BIOMETRIC', label: 'Biometric Notice (face / fingerprint)', audience: 'ALL' },
];
const AUDIENCE: Record<string, string> = { OWNER: 'Company Owner', ADMINS: 'Admins', ALL: 'Everyone' };
const kindLabel = (k: string) => KINDS.find((x) => x.id === k)?.label ?? k;

function EnforceCard() {
  const toast = useToast();
  const s = useLoad(() => api.subSettings({}));
  const [busy, setBusy] = useState(false);
  const on = Boolean((s.data as AnyObj | null)?.enforce_legal_acceptance);
  const set = async (v: boolean) => {
    setBusy(true);
    const r = await api.subSettings({ enforce_legal_acceptance: v });
    setBusy(false);
    toast(r.ok, r.message || (r.ok ? 'Saved.' : 'Failed.'));
    if (r.ok) s.reload();
  };
  return (
    <Card className="mb">
      <div className="row between wrap" style={{ gap: 12 }}>
        <div style={{ flex: 1, minWidth: 220 }}>
          <div className="cell-main">Block Until Accepted <InfoTip>Off: documents are shown and can be accepted, nothing is blocked. On: after the grace days, people who have not accepted are blocked (except sign-in, legal pages and their profile) until they accept.</InfoTip></div>
          <div className="cell-sub">{on ? 'On: people must accept required documents to keep using the apps.' : 'Off: documents are shown, nothing is blocked.'}</div>
        </div>
        <Switch checked={on} disabled={busy || s.loading} onChange={(v) => void set(v)} />
      </div>
      {!on && <div className="alert warn mt-s"><CircleAlert />Turn this on only after the apps show the accept screen, or people will be blocked without a way to accept.</div>}
    </Card>
  );
}

function LegalTab() {
  const toast = useToast();
  const list = useLoad(() => api.suLegalList(), []);
  const [open, setOpen] = useState(false);
  const [report, setReport] = useState<AnyObj | null>(null);
  const blank = { kind: 'TERMS', version: '', title: '', url: '', content: '', audience: 'OWNER', requires: true, from: '', grace: '0', major: true, summary: '' };
  const [f, setF] = useState(blank);
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof blank, v: string | boolean) => setF((x) => ({ ...x, [k]: v }));

  const rows = Array.isArray(list.data) ? list.data : [];
  const ready = f.version.trim() && f.title.trim() && (f.url.trim() || f.content.trim());

  const publish = async () => {
    if (!ready) return;
    const bad = checkAll({ url: [f.url, R.url], version: [f.version, R.maxLen(20)], title: [f.title, R.maxLen(200)], grace_days: [f.grace, R.num(0, 60, true)] });
    if (f.from && Number.isNaN(new Date(f.from).getTime())) bad.effective_from = ['Pick a valid date and time.'];
    if (Object.keys(bad).length) { setErrors(bad); return; }
    setBusy(true); setErrors({});
    const r = await api.suLegalPublish({
      kind: f.kind, version: f.version.trim(), title: f.title.trim(),
      ...(f.url.trim() ? { url: f.url.trim() } : {}),
      ...(f.content.trim() ? { content: f.content.trim() } : {}),
      audience: f.audience as 'OWNER' | 'ADMINS' | 'ALL',
      requires_acceptance: f.requires,
      ...(f.from ? { effective_from: new Date(f.from).toISOString() } : {}),
      grace_days: Math.max(0, Math.min(60, Number(f.grace) || 0)),
      major_change: f.major,
      ...(f.summary.trim() ? { change_summary: f.summary.trim() } : {}),
    });
    setBusy(false);
    toast(r.ok, r.message || (r.ok ? 'Published.' : 'Failed.'));
    if (r.ok) { setOpen(false); setF(blank); list.reload(); } else setErrors(r.errors);
  };

  const inFuture = (d: AnyObj) => d.effective_from && new Date(d.effective_from).getTime() > Date.now();

  return (
    <>
      <EnforceCard />
      <Card body={false}>
        <div className="toolbar" style={{ justifyContent: 'space-between' }}>
          <div className="cell-sub">{rows.length} version(s)</div>
          <button className="btn primary" onClick={() => { setF(blank); setErrors({}); setOpen(true); }}><Plus />Publish New Version</button>
        </div>
        {list.loading && !list.data ? <Loading /> : list.error ? <div className="card-body"><div className="alert bad">{list.error}</div></div> : rows.length === 0 ? (
          <Empty icon={<FileText />} title="No Legal Documents Yet" />
        ) : (
          <div className="table-wrap"><table className="table">
            <thead><tr><th>Document</th><th>Version</th><th>Who Accepts</th><th>In Effect From</th><th>Accepted</th><th>Status</th><th /></tr></thead>
            <tbody>{rows.map((d: AnyObj) => (
              <tr key={d.id}>
                <td>
                  <div className="cell-main">{d.title}</div>
                  <div className="cell-sub">{d.kind_label || kindLabel(d.kind)}{d.url && <> · <a href={d.url} target="_blank" rel="noreferrer">Link</a></>}</div>
                  {d.change_summary && <div className="cell-sub clip" style={{ maxWidth: 280 }} title={d.change_summary}>{d.change_summary}</div>}
                </td>
                <td className="mono">{d.version}
                  <div className="legal-flags">{d.major_change === false && <Badge tone="grey">Wording Fix</Badge>}</div>
                </td>
                <td className="cell-sub">{d.requires_acceptance === false ? 'Shown only' : AUDIENCE[d.audience] ?? d.audience ?? '–'}</td>
                <td className="nowrap cell-sub">{fmtDate(d.effective_from || d.published_at)}{d.grace_days ? <div>+{d.grace_days} grace days</div> : null}</td>
                <td>{d.acceptances ?? d.accepted_count ?? 0}</td>
                <td>{inFuture(d) ? <Badge tone="amber">Upcoming</Badge> : d.is_current ? <Badge tone="green">Current</Badge> : <Badge tone="grey">Old</Badge>}</td>
                <td className="act">{d.requires_acceptance !== false && <button className="btn sm" onClick={() => setReport(d)}><Users />Acceptance</button>}</td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </Card>

      <Modal open={open} onClose={() => setOpen(false)} title="Publish Legal Document" icon={<FileText />} wide
        footer={<><button className="btn" onClick={() => setOpen(false)}>Cancel</button><button className="btn primary" disabled={busy || !ready} onClick={() => void publish()}>{busy && <Spinner />}Publish</button></>}>
        <div className="form-grid">
          <Field label="Document" error={errors.kind?.[0]}>
            <select className="select" value={f.kind} onChange={(e) => { const k = KINDS.find((x) => x.id === e.target.value)!; setF((x) => ({ ...x, kind: k.id, audience: k.audience })); }}>
              {KINDS.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}
            </select>
          </Field>
          <Field label="Version" required error={errors.version?.[0]}><input className="input mono" placeholder="e.g. 2.0" value={f.version} onChange={(e) => set('version', e.target.value)} /></Field>
          <div className="full"><Field label="Title" required error={errors.title?.[0]}><input className="input" value={f.title} onChange={(e) => set('title', e.target.value)} /></Field></div>
          <div className="full"><Field label="What Changed" hint="Shown to people above the accept button." error={errors.change_summary?.[0]}><input className="input" placeholder="e.g. Added refund rules for yearly plans" value={f.summary} onChange={(e) => set('summary', e.target.value)} /></Field></div>
          <Field label={<>Who Must Accept <InfoTip>Company Owner: only the owner of each company. Admins: owners and admins. Everyone: every person who signs in.</InfoTip></>} error={errors.audience?.[0]}>
            <select className="select" value={f.audience} onChange={(e) => set('audience', e.target.value)}>
              <option value="OWNER">Company Owner</option><option value="ADMINS">Admins</option><option value="ALL">Everyone</option>
            </select>
          </Field>
          <Field label={<>In Effect From <InfoTip>Leave empty to start now. A later date announces it first; it takes effect then.</InfoTip></>} error={errors.effective_from?.[0]}>
            <input className="input" type="datetime-local" value={f.from} onChange={(e) => set('from', e.target.value)} />
          </Field>
          <Field label={<>Grace Days <InfoTip>For this many days after it takes effect the document is only shown, not blocking (0 to 60).</InfoTip></>} error={errors.grace_days?.[0]}>
            <input className="input" type="number" min={0} max={60} value={f.grace} onChange={(e) => set('grace', e.target.value)} />
          </Field>
          <div className="stack" style={{ gap: 10, justifyContent: 'flex-end' }}>
            <Switch checked={f.requires} onChange={(v) => set('requires', v)} label="People must accept it" />
            <Switch checked={f.major} onChange={(v) => set('major', v)} label={<>Major change <InfoTip>Off = a wording fix: people who accepted the previous version do not need to accept again.</InfoTip></>} />
          </div>
          <div className="full"><Field label="External Link (optional)" error={errors.url?.[0]}><input className="input" placeholder="https://..." value={f.url} onChange={(e) => set('url', e.target.value)} /></Field></div>
          <div className="full"><Field label="Content (optional if a link is given)" error={errors.content?.[0]}><textarea className="textarea" rows={6} value={f.content} onChange={(e) => set('content', e.target.value)} /></Field></div>
        </div>
      </Modal>
      {report && <ReportModal doc={report} onClose={() => setReport(null)} />}
    </>
  );
}

function ReportModal({ doc, onClose }: { doc: AnyObj; onClose: () => void }) {
  const r = useLoad(() => api.suLegalReport({ document_id: doc.id }), [doc.id]);
  const [q, setQ] = useState('');
  const [pendingOnly, setPendingOnly] = useState(false);
  const d = r.data;
  const rows = (d?.companies ?? []).filter((c) => (!pendingOnly || c.pending > 0) && c.name.toLowerCase().includes(q.trim().toLowerCase()));
  const rp = usePaged(rows, 20);
  const pct = d && d.required ? Math.round((d.accepted / d.required) * 100) : 0;
  return (
    <Modal open onClose={onClose} title={`Acceptance · ${doc.title} ${doc.version}`} icon={<Users />} wide
      footer={<button className="btn" onClick={onClose}>Close</button>}>
      {r.loading && !d ? <Loading /> : r.error ? <div className="alert bad"><CircleAlert />{r.error}</div> : d ? (
        <div className="stack" style={{ gap: 14 }}>
          <div className="grid g3">
            <div className="mini-stat"><small>Must Accept</small><b>{d.required}</b></div>
            <div className="mini-stat"><small>Accepted</small><b className="t-green-text">{d.accepted}</b></div>
            <div className="mini-stat"><small>Pending</small><b className={d.pending ? 't-amber-text' : ''}>{d.pending}</b></div>
          </div>
          <div className="bar-h"><span style={{ width: `${pct}%`, background: 'var(--green)' }} /></div>
          <div className="row wrap" style={{ gap: 10 }}>
            <input className="input" style={{ flex: 1, minWidth: 180 }} placeholder="Search company" value={q} onChange={(e) => setQ(e.target.value)} />
            <Switch checked={pendingOnly} onChange={setPendingOnly} label="Pending only" />
          </div>
          {rows.length === 0 ? <Empty icon={<Users />} title="No Companies" /> : (
            <><div className="table-wrap"><table className="table">
              <thead><tr><th>Company</th><th>Accepted</th><th>Pending</th><th>Owner</th></tr></thead>
              <tbody>{rp.slice.map((c) => (
                <tr key={c.organization_id}>
                  <td className="cell-main">{c.name}</td>
                  <td>{c.accepted} / {c.required}</td>
                  <td>{c.required === 0 ? <Badge tone="grey">No One Needed</Badge> : c.pending ? <Badge tone="amber">{c.pending}</Badge> : <Badge tone="green">Done</Badge>}</td>
                  <td>{c.owner_accepted ? <Badge tone="green">Accepted</Badge> : <Badge tone="grey">Not Yet</Badge>}</td>
                </tr>
              ))}</tbody>
            </table></div><Pager {...rp} noun="companies" /></>
          )}
        </div>
      ) : null}
    </Modal>
  );
}

function SignupsTab() {
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const list = useLoad(() => api.suSignupsList({ ...(status ? { status } : {}), ...(search.trim() ? { search: search.trim() } : {}) }), [status, search]);
  const rows = Array.isArray(list.data) ? list.data : [];
  const ps = usePaged(rows, 20);

  return (
    <Card body={false}>
      <div className="toolbar">
        <input className="input" style={{ maxWidth: 260 }} placeholder="Search email / company" value={search} onChange={(e) => setSearch(e.target.value)} />
        <select className="select" style={{ width: 'auto' }} value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All Statuses</option>
          <option value="PENDING">PENDING</option>
          <option value="DONE">DONE</option>
          <option value="EXPIRED">EXPIRED</option>
        </select>
      </div>
      {list.loading && !list.data ? <Loading /> : rows.length === 0 ? <Empty icon={<Users />} title="No Sign-ups" /> : (
        <><div className="table-wrap"><table className="table">
          <thead><tr><th>Company</th><th>Contact</th><th>Status</th><th>Created</th></tr></thead>
          <tbody>{ps.slice.map((r: AnyObj, i: number) => (
            <tr key={r.id ?? i}>
              <td><b>{r.organization_name}</b></td>
              <td className="cell-sub">{r.email} · {r.mobile}</td>
              <td><Badge tone={r.status === 'DONE' ? 'green' : r.status === 'PENDING' ? 'blue' : 'grey'}>{r.status}</Badge></td>
              <td className="nowrap cell-sub">{fmtDate(r.created_at)}</td>
            </tr>
          ))}</tbody>
        </table></div><Pager {...ps} noun="sign-ups" /></>
      )}
    </Card>
  );
}

function ExportsTab() {
  const toast = useToast();
  const orgs = useLoad(() => api.orgList('ALL'));
  const [orgId, setOrgId] = useState('');
  const list = useLoad(() => (orgId ? api.suDataExportList(Number(orgId)) : Promise.resolve({ ok: true, status: 200, message: '', data: [] as AnyObj[], errors: {}, raw: {} })), [orgId]);
  const [busy, setBusy] = useState(false);

  const req = async () => {
    if (!orgId) return;
    setBusy(true);
    const r = await api.suDataExportReq(Number(orgId));
    setBusy(false);
    toast(r.ok, r.message || (r.ok ? 'Export requested.' : 'Failed.'));
    if (r.ok) list.reload();
  };
  const dl = async (id: number) => {
    const r = await api.suDataExportDl(id);
    if (!r.ok || !r.data) { toast(false, r.message || 'Download failed.'); return; }
    saveBlob(r.data.blob, r.data.filename);
  };
  const del = async (id: number) => {
    setBusy(true);
    const r = await api.suDataExportDel(id);
    setBusy(false);
    toast(r.ok, r.message || (r.ok ? 'Export deleted.' : 'Failed.'));
    if (r.ok) list.reload();
  };
  const rows = Array.isArray(list.data) ? list.data : [];
  const pe = usePaged(rows, 20);

  return (
    <Card body={false}>
      <div className="toolbar">
        <select className="select" style={{ minWidth: 260 }} value={orgId} onChange={(e) => setOrgId(e.target.value)}>
          <option value="">Select company…</option>
          {(orgs.data ?? []).map((o) => <option key={o.id} value={o.id}>{o.organization_name}</option>)}
        </select>
        <button className="btn primary" disabled={!orgId || busy} onClick={() => void req()}>{busy && <Spinner />}Request Export (ZIP)</button>
      </div>
      {!orgId ? <Empty icon={<Download />} title="Choose a Company" text="Pick a company to view or request full data exports." /> : list.loading ? <Loading /> : rows.length === 0 ? <Empty icon={<Download />} title="No Exports Yet" /> : (
        <><div className="table-wrap"><table className="table">
          <thead><tr><th>ID</th><th>Status</th><th>Size</th><th>Expires</th><th /></tr></thead>
          <tbody>{pe.slice.map((e: AnyObj) => (
            <tr key={e.id}>
              <td className="mono">{e.id}</td>
              <td><Badge tone={e.status === 'DONE' || e.status === 'READY' ? 'green' : e.status === 'FAILED' ? 'red' : e.status === 'DELETED' ? 'grey' : 'blue'}>{e.status_label || (e.status === 'DONE' ? 'Ready' : e.status)}</Badge></td>
              <td className="nowrap cell-sub">{e.size_display || (e.size_bytes ? `${Math.round(e.size_bytes / 1024)} KB` : '–')}</td>
              <td className="nowrap cell-sub">{e.expires_at ? fmtDate(e.expires_at) : '–'}</td>
              <td className="act">
                {(e.status === 'DONE' || e.status === 'READY') && <button className="btn sm" onClick={() => void dl(e.id)}><Download />Download</button>}
                {e.status !== 'DELETED' && <button className="icon-btn danger" disabled={busy} title="Delete export" onClick={() => void del(e.id)}><Trash2 /></button>}
              </td>
            </tr>
          ))}</tbody>
        </table></div><Pager {...pe} noun="exports" /></>
      )}
    </Card>
  );
}

function DeletionTab() {
  const toast = useToast();
  const list = useLoad(api.suDeletionList);
  const [target, setTarget] = useState<AnyObj | null>(null);
  const [preview, setPreview] = useState<AnyObj | null>(null);
  const [confirmName, setConfirmName] = useState('');
  const [reason, setReason] = useState('');
  const [beforeRetention, setBeforeRetention] = useState(false);
  const [busy, setBusy] = useState(false);

  const d = (list.data ?? {}) as AnyObj;
  const companies = Array.isArray(d.companies) ? d.companies : Array.isArray(d.closed) ? d.closed : Array.isArray(list.data) ? list.data : [];
  const pd = usePaged(companies, 20);

  const openPreview = async (c: AnyObj) => {
    setTarget(c); setPreview(null); setConfirmName(''); setReason(''); setBeforeRetention(false);
    const r = await api.suDeletionPreview(c.organization_id ?? c.id);
    if (r.ok && r.data) setPreview(r.data as AnyObj);
    else toast(false, r.message || 'Could not load preview.');
  };

  const runDelete = async () => {
    if (!target || !confirmName.trim() || !reason.trim()) return;
    setBusy(true);
    const r = await api.suDeletionRun({
      organization_id: target.organization_id ?? target.id,
      confirm_name: confirmName.trim(),
      reason: reason.trim(),
      before_retention: beforeRetention,
    });
    setBusy(false);
    toast(r.ok, r.message || (r.ok ? 'Deletion started.' : 'Failed.'));
    if (r.ok) { setTarget(null); list.reload(); }
  };

  return (
    <Card body={false}>
      {list.loading && !list.data ? <Loading /> : companies.length === 0 ? <Empty icon={<Trash2 />} title="No Closed Companies" /> : (
        <><div className="table-wrap"><table className="table">
          <thead><tr><th>Company</th><th>State</th><th>Days Left / Delete From</th><th /></tr></thead>
          <tbody>{pd.slice.map((c: AnyObj) => (
            <tr key={c.organization_id ?? c.id}>
              <td><b>{c.organization_name || c.name}</b></td>
              <td><Badge tone={c.state === 'DUE' ? 'red' : c.state === 'WAITING' ? 'amber' : 'grey'}>{c.state}</Badge></td>
              <td className="cell-sub">{c.days_left != null ? `${c.days_left} day(s) left` : ''}{c.delete_from ? ` · ${fmtDate(c.delete_from)}` : ''}</td>
              <td className="act">{c.state !== 'DELETED' && <button className="btn sm danger" onClick={() => void openPreview(c)}><Trash2 />Delete Data</button>}</td>
            </tr>
          ))}</tbody>
        </table></div><Pager {...pd} noun="companies" /></>
      )}

      <Modal open={!!target} onClose={() => setTarget(null)} wide title={`Delete Data: ${target?.organization_name || target?.name || ''}`} icon={<Trash2 />} tone="red"
        footer={<><button className="btn" onClick={() => setTarget(null)}>Cancel</button><button className="btn danger" disabled={busy || confirmName.trim() !== (target?.organization_name || target?.name) || !reason.trim()} onClick={() => void runDelete()}>{busy && <Spinner />}Permanently Delete</button></>}>
        <div className="stack" style={{ gap: 14 }}>
          <div className="alert bad"><CircleAlert />This permanently deletes all company rows, stored files, and anonymises logins. Legal/accounting records (invoices, payments, audit logs) are kept. This CANNOT be undone.</div>
          {preview && (
            <dl className="dl">
              <div><dt>Files</dt><dd>{preview.files ?? '–'}</dd></div>
              <div><dt>Logins to anonymise</dt><dd>{preview.logins_to_anonymise ?? preview.logins ?? '–'}</dd></div>
            </dl>
          )}
          <Field label={`Type exact company name: "${target?.organization_name || target?.name}"`} required>
            <input className="input" value={confirmName} onChange={(e) => setConfirmName(e.target.value)} />
          </Field>
          <Field label="Reason" required><input className="input" value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
          {target?.state === 'WAITING' && <Switch checked={beforeRetention} onChange={setBeforeRetention} label="Delete before retention period ends" />}
        </div>
      </Modal>
    </Card>
  );
}
