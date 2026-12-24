import { useState } from 'react';
import { CircleAlert, Download, FileText, Plus, ShieldCheck, Trash2, Users } from 'lucide-react';
import { fmtDate } from '../core/format';
import { saveBlob } from '../core/http';
import { useLoad } from '../core/useLoad';
import { useToast } from '../components/toast';
import { Badge, Card, Empty, Field, Loading, Modal, PageHead, Spinner, Switch } from '../components/ui';
import * as api from '../services/api';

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

function LegalTab() {
  const toast = useToast();
  const list = useLoad(() => api.suLegalList(), []);
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState('TERMS');
  const [version, setVersion] = useState('');
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [content, setContent] = useState('');
  const [busy, setBusy] = useState(false);

  const rows = Array.isArray(list.data) ? list.data : [];

  const publish = async () => {
    if (!version.trim() || !title.trim() || (!url.trim() && !content.trim())) return;
    setBusy(true);
    const r = await api.suLegalPublish({
      kind,
      version: version.trim(),
      title: title.trim(),
      ...(url.trim() ? { url: url.trim() } : {}),
      ...(content.trim() ? { content: content.trim() } : {}),
    });
    setBusy(false);
    toast(r.ok, r.message || (r.ok ? 'Published.' : 'Failed.'));
    if (r.ok) { setOpen(false); setVersion(''); setTitle(''); setUrl(''); setContent(''); list.reload(); }
  };

  return (
    <Card body={false}>
      <div className="toolbar" style={{ justifyContent: 'space-between' }}>
        <div className="cell-sub">{rows.length} version(s)</div>
        <button className="btn primary" onClick={() => setOpen(true)}><Plus />Publish New Version</button>
      </div>
      {list.loading && !list.data ? <Loading /> : list.error ? <div className="card-body"><div className="alert bad">{list.error}</div></div> : rows.length === 0 ? (
        <Empty icon={<FileText />} title="No Legal Documents Yet" />
      ) : (
        <div className="table-wrap"><table className="table">
          <thead><tr><th>Kind</th><th>Version</th><th>Title</th><th>Acceptances</th><th>Published</th><th>Status</th></tr></thead>
          <tbody>{rows.map((d: AnyObj) => (
            <tr key={d.id}>
              <td><Badge tone="blue">{d.kind}</Badge></td>
              <td className="mono">{d.version}</td>
              <td>{d.title}{d.url && <div className="cell-sub"><a href={d.url} target="_blank" rel="noreferrer">{d.url}</a></div>}</td>
              <td>{d.acceptances ?? d.accepted_count ?? 0}</td>
              <td className="nowrap cell-sub">{fmtDate(d.published_at || d.created_at)}</td>
              <td>{d.is_current ? <Badge tone="green">Current</Badge> : <Badge tone="grey">Old</Badge>}</td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
      <Modal open={open} onClose={() => setOpen(false)} title="Publish Legal Document" icon={<FileText />} wide
        footer={<><button className="btn" onClick={() => setOpen(false)}>Cancel</button><button className="btn primary" disabled={busy || !version.trim() || !title.trim() || (!url.trim() && !content.trim())} onClick={() => void publish()}>{busy && <Spinner />}Publish</button></>}>
        <div className="form-grid">
          <Field label="Kind"><select className="select" value={kind} onChange={(e) => setKind(e.target.value)}><option value="TERMS">Terms of Service</option><option value="PRIVACY">Privacy Policy</option></select></Field>
          <Field label="Version" required><input className="input mono" placeholder="e.g. 2.0" value={version} onChange={(e) => setVersion(e.target.value)} /></Field>
          <div className="full"><Field label="Title" required><input className="input" value={title} onChange={(e) => setTitle(e.target.value)} /></Field></div>
          <div className="full"><Field label="External URL (optional)"><input className="input" placeholder="https://..." value={url} onChange={(e) => setUrl(e.target.value)} /></Field></div>
          <div className="full"><Field label="Content (optional if URL given)"><textarea className="textarea" rows={6} value={content} onChange={(e) => setContent(e.target.value)} /></Field></div>
        </div>
      </Modal>
    </Card>
  );
}

function SignupsTab() {
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const list = useLoad(() => api.suSignupsList({ ...(status ? { status } : {}), ...(search.trim() ? { search: search.trim() } : {}) }), [status, search]);
  const rows = Array.isArray(list.data) ? list.data : [];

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
        <div className="table-wrap"><table className="table">
          <thead><tr><th>Company</th><th>Contact</th><th>Status</th><th>Created</th></tr></thead>
          <tbody>{rows.map((r: AnyObj, i: number) => (
            <tr key={r.id ?? i}>
              <td><b>{r.organization_name}</b></td>
              <td className="cell-sub">{r.email} · {r.mobile}</td>
              <td><Badge tone={r.status === 'DONE' ? 'green' : r.status === 'PENDING' ? 'blue' : 'grey'}>{r.status}</Badge></td>
              <td className="nowrap cell-sub">{fmtDate(r.created_at)}</td>
            </tr>
          ))}</tbody>
        </table></div>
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
        <div className="table-wrap"><table className="table">
          <thead><tr><th>ID</th><th>Status</th><th>Size</th><th>Expires</th><th /></tr></thead>
          <tbody>{rows.map((e: AnyObj) => (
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
        </table></div>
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
        <div className="table-wrap"><table className="table">
          <thead><tr><th>Company</th><th>State</th><th>Days Left / Delete From</th><th /></tr></thead>
          <tbody>{companies.map((c: AnyObj) => (
            <tr key={c.organization_id ?? c.id}>
              <td><b>{c.organization_name || c.name}</b></td>
              <td><Badge tone={c.state === 'DUE' ? 'red' : c.state === 'WAITING' ? 'amber' : 'grey'}>{c.state}</Badge></td>
              <td className="cell-sub">{c.days_left != null ? `${c.days_left} day(s) left` : ''}{c.delete_from ? ` · ${fmtDate(c.delete_from)}` : ''}</td>
              <td className="act">{c.state !== 'DELETED' && <button className="btn sm danger" onClick={() => void openPreview(c)}><Trash2 />Delete Data</button>}</td>
            </tr>
          ))}</tbody>
        </table></div>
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
