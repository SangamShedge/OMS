import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Download, Eye, FileSpreadsheet, RotateCcw, Trash2 } from 'lucide-react';
import { Card, PageHeader, Banner } from '../../components/Page';
import { Async } from '../../components/EmptyState';
import { DataTable } from '../../components/DataTable';
import { ServerPager } from '../../components/ServerPager';
import { Modal } from '../../components/Modal';
import { FileUpload } from '../../components/FileUpload';
import { CheckField, SelectField, TextField } from '../../components/Field';
import { EmployeeSelect } from '../../components/EmployeePicker';
import { ToneBadge } from '../../components/Badge';
import type { Tone } from '../../components/Badge';
import { useToast } from '../../components/Toast';
import { useConfirm } from '../../components/ConfirmDialog';
import { useApi } from '../../core/useApi';
import { useAuth } from '../../core/auth';
import { downloadBlob } from '../../core/xlsx';
import { fmtDate, fmtDateTime } from '../../core/format';
import { DAY_ACTIONS } from '../../models/attendance63';
import type { AttendanceImportJob, DateOrder, ImportField, ImportShape, InspectResult, MatchBy } from '../../models/attendance63';
import * as svc from '../../services/attendance63';
import './attendance-import.css';
import '../imports/imports.css';

const STATUS_TONE: Record<string, Tone> = { PREVIEW: 'info', QUEUED: 'pending', RUNNING: 'pending', DONE: 'good', FAILED: 'bad', CANCELLED: 'neutral', UNDONE: 'neutral' };
const MAX_MB = 10;
/** "2026-12-21T09:05:00+05:30" -> "09:05" (with "+1 day" when it falls on the next date) */
function tm(v: string | null | undefined, day?: string) {
  if (!v) return '—';
  const m = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})/.exec(v);
  if (!m) return v;
  return day && m[1] !== day ? `${m[2]} (next day)` : m[2];
}
const count = (v: unknown) => (Array.isArray(v) ? v.length : typeof v === 'number' ? v : 0);
const FIELD_ORDER: ImportField[] = ['person', 'name', 'datetime', 'date', 'time', 'in_time', 'out_time', 'direction', 'status'];
const FIELD_HELP: Record<ImportField, string> = {
  person: 'Device ID or employee code (required)', name: 'Name, only shown to help you', datetime: 'Date and time of one punch',
  date: 'Date', time: 'Time of one punch', in_time: 'First punch of the day', out_time: 'Last punch of the day',
  direction: 'In / out (only informs)', status: 'P / A / HD',
};

/** Attendance → Import from device (batch 63): bring in punch logs or registers from any attendance machine, with history and undo. */
export default function AttendanceImport() {
  const toast = useToast();
  const confirm = useConfirm();
  const { can } = useAuth();
  const [params, setParams] = useSearchParams();
  const [page, setPage] = useState(1);
  const [wizard, setWizard] = useState(false);
  const [openJob, setOpenJob] = useState<number | null>(null);
  const q = useApi(() => svc.jobList(page), [page]);
  useEffect(() => { const j = Number(params.get('job')); if (j) setOpenJob(j); }, [params]);
  const closeJob = () => { setOpenJob(null); if (params.get('job')) { params.delete('job'); setParams(params, { replace: true }); } };

  async function template() {
    const r = await svc.registerTemplate();
    if (r.ok && r.data) downloadBlob(r.data.blob, r.data.filename); else toast.result(r);
  }
  async function resultFile(id: number) {
    const r = await svc.jobResultFile(id);
    if (r.ok && r.data) downloadBlob(r.data.blob, r.data.filename); else toast.result(r);
  }
  async function undo(j: AttendanceImportJob) {
    if (!(await confirm({ title: 'Undo this import', message: `Put every day from "${j.file_name}" back as it was? Days added are removed and merged days get their old times. Days whose payroll was finalised since are kept. You can undo an import only once.`, confirmText: 'Undo import', danger: true }))) return;
    const r = await svc.importUndo(j.id); toast.result(r);
    if (r.ok) q.reload();
  }

  return (
    <div className="att-page">
      <PageHeader title="Import from device" subtitle="Bring in punches from any fingerprint or face machine, or a hand register, as an Excel, CSV or text file."
        actions={<div className="row-actions">
          <button className="btn" onClick={() => void template()}><Download size={15} /> Register template</button>
          <button className="btn btn-primary" onClick={() => setWizard(true)}><Download size={15} /> Import a file</button>
        </div>} />
      <div className="stack">
        <Card>
          <div className="ai-steps">
            {['Upload the file', 'Match the columns', 'Check the days', 'Import'].map((t, i) => (
              <div key={t} className="ai-step"><span>{i + 1}</span>{t}</div>
            ))}
          </div>
          <p className="small muted" style={{ margin: '10px 0 0' }}>
            Works with ZKTeco, eSSL and most other machines (.xlsx, .csv, .txt, .dat; old .xls files: save as .xlsx first). Up to 60,000 rows and {MAX_MB} MB.
            People are found by their <b>Device ID</b> (set on the employee) or employee code. Approved leave, finalised payroll and days marked by hand are never changed.
          </p>
        </Card>
        <Card flush>
          <Async loading={q.loading} error={q.error} hasData={!!q.data} onRetry={q.retry}>
            <DataTable rows={q.data?.items ?? []} rowKey={(j) => j.id} onRowClick={(j) => setOpenJob(j.id)}
              emptyTitle="No device imports yet" emptyHint="Click “Import a file” to bring in your first attendance file."
              columns={[
                { header: 'File', render: (j) => <><b className="ai-file"><FileSpreadsheet size={14} /> {j.file_name}</b><div className="small muted">#{j.id}</div></> },
                { header: 'Days', render: (j) => j.status === 'PREVIEW' || j.status === 'CANCELLED' ? `${j.valid_rows} ready · ${j.error_rows} skipped` : `${j.done_rows} imported${j.failed_rows ? ` · ${j.failed_rows} not` : ''}` },
                { header: 'Status', render: (j) => <ToneBadge tone={STATUS_TONE[j.status] ?? 'neutral'}>{j.status_label}</ToneBadge> },
                { header: 'Started', hideOnMobile: true, render: (j) => <>{fmtDateTime(j.created_at)}<div className="small muted">{j.created_by_name ?? ''}</div></> },
              ]}
              actions={[
                { label: 'Open', icon: <Eye size={16} />, inline: true, onClick: (j) => setOpenJob(j.id) },
                { label: 'Result file', icon: <Download size={16} />, hidden: (j) => j.status !== 'DONE' && j.status !== 'UNDONE', onClick: (j) => void resultFile(j.id) },
                { label: 'Undo import', icon: <RotateCcw size={16} />, danger: true, hidden: (j) => j.status !== 'DONE' || !can('attendance.correct'), onClick: (j) => void undo(j) },
              ]} />
            <ServerPager pagination={q.data?.pagination} page={page} onPage={setPage} noun="imports" />
          </Async>
        </Card>
      </div>
      {wizard && <ImportWizard onClose={() => setWizard(false)} onDone={() => { setWizard(false); q.reload(); }} />}
      {openJob != null && <JobDialog id={openJob} onClose={closeJob} onUndo={(j) => { closeJob(); void undo(j); }} onResult={(id) => void resultFile(id)} />}
    </div>
  );
}

// ---------------------------------------------------------------- the 4-step wizard
type Step = 'upload' | 'match' | 'preview';

function ImportWizard({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const { can } = useAuth();
  const [step, setStep] = useState<Step>('upload');
  const [file, setFile] = useState<File | null>(null);
  const [info, setInfo] = useState<InspectResult | null>(null);
  const [mapping, setMapping] = useState<Partial<Record<ImportField, string>>>({});
  const [shape, setShape] = useState<ImportShape>('PUNCH_LOG');
  const [dateOrder, setDateOrder] = useState<DateOrder>('DMY');
  const [matchBy, setMatchBy] = useState<MatchBy>('AUTO');
  const [profileId, setProfileId] = useState('');
  const [saveName, setSaveName] = useState('');
  const [overwrite, setOverwrite] = useState(false);
  const [reason, setReason] = useState('');
  const [job, setJob] = useState<AttendanceImportJob | null>(null);
  const [links, setLinks] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  async function inspect(f: File) {
    if (f.size > MAX_MB * 1024 * 1024) { setErr(`The file is larger than ${MAX_MB} MB.`); return; }
    setFile(f); setErr(''); setBusy(true);
    const r = await svc.importInspect(f);
    setBusy(false);
    if (!r.ok || !r.data) { setErr(r.message || 'The file could not be read.'); return; }
    const d = r.data;
    setInfo(d); setMapping(d.mapping ?? {}); setShape(d.shape); setDateOrder(d.date_order);
    setProfileId(d.matching_profile_id ? String(d.matching_profile_id) : '');
    setStep('match');
  }

  function useProfile(id: string) {
    setProfileId(id);
    const p = info?.profiles.find((x) => String(x.id) === id);
    if (p) { setMapping(p.mapping); setShape(p.shape); setDateOrder(p.date_order); setMatchBy(p.match_by); }
  }

  /** column name -> field, for the dropdown above each column */
  const fieldOf = useMemo(() => {
    const m: Record<string, ImportField> = {};
    (Object.entries(mapping) as [ImportField, string][]).forEach(([k, col]) => { if (col) m[col] = k; });
    return m;
  }, [mapping]);
  function setColumn(col: string, field: string) {
    setProfileId('');
    setMapping((m) => {
      const next = { ...m };
      (Object.keys(next) as ImportField[]).forEach((k) => { if (next[k] === col) delete next[k]; });
      if (field) next[field as ImportField] = col;
      return next;
    });
  }
  const mapErr = (() => {
    if (!mapping.person) return 'Pick the column with the person ID or employee code.';
    if (shape === 'PUNCH_LOG' && !mapping.datetime && !(mapping.date && mapping.time)) return 'A punch log needs “Date and time”, or “Date” and “Time”.';
    if (shape === 'DAILY_SUMMARY' && !mapping.date) return 'A daily register needs a “Date” column.';
    if (shape === 'DAILY_SUMMARY' && !mapping.in_time && !mapping.out_time && !mapping.status) return 'A daily register needs In / Out times or a Status column.';
    return '';
  })();

  async function preview() {
    if (!file) return;
    if (mapErr) { setErr(mapErr); return; }
    if (overwrite && !reason.trim()) { setErr('Give a reason for replacing days marked by hand.'); return; }
    setErr(''); setBusy(true);
    const r = await svc.importPreview(file, profileId
      ? { profile_id: Number(profileId), overwrite, reason }
      : { shape, mapping: mapping as Record<string, string>, date_order: dateOrder, match_by: matchBy, overwrite, reason, save_profile_name: saveName.trim() });
    setBusy(false);
    if (!r.ok || !r.data) { setErr(r.message || 'The preview failed.'); return; }
    setJob(r.data); setLinks({}); setStep('preview');
    if (saveName.trim()) toast.ok(`Layout “${saveName.trim()}” saved for next time.`);
  }

  async function saveLinks() {
    const rows = Object.entries(links).filter(([, v]) => v).map(([device_id, v]) => ({ device_id, employee_id: Number(v) }));
    if (!rows.length) return;
    setBusy(true);
    const r = await svc.linkIds(rows);
    setBusy(false); toast.result(r);
    if (r.ok) { setSaveName(''); await preview(); }
  }

  async function doImport() {
    if (!job) return;
    setBusy(true);
    const r = await svc.jobConfirm(job.id);
    setBusy(false);
    if (!r.ok) { setErr(r.message || 'The import could not start.'); return; }
    toast.ok('Import started. You get a notification when it is done.');
    onDone();
  }

  async function cancel() {
    if (job && job.status === 'PREVIEW') await svc.jobCancel(job.id);
    onClose();
  }

  const a = job?.attendance;
  const summary = a?.summary ?? {};
  const good = Object.entries(summary).filter(([k, n]) => n > 0 && DAY_ACTIONS[k]?.good);
  const skipped = Object.entries(summary).filter(([k, n]) => n > 0 && !DAY_ACTIONS[k]?.good);
  const unmatched = a?.unmatched ?? [];
  const ready = job?.valid_rows ?? 0;

  const footer = step === 'upload'
    ? <button className="btn" onClick={onClose}>Cancel</button>
    : step === 'match'
      ? <>
        <button className="btn" onClick={() => { setStep('upload'); setInfo(null); setFile(null); }}>Choose another file</button>
        <button className="btn btn-primary" disabled={busy} onClick={() => void preview()}>{busy ? 'Checking…' : 'Check the days'}</button>
      </>
      : <>
        <button className="btn" onClick={() => void cancel()}>Cancel</button>
        <button className="btn" onClick={() => setStep('match')}>Back to columns</button>
        <button className="btn btn-primary" disabled={busy || ready === 0} onClick={() => void doImport()}>{busy ? 'Starting…' : `Import ${ready} day${ready === 1 ? '' : 's'}`}</button>
      </>;

  return (
    <Modal open title="Import attendance from a file" onClose={() => void cancel()} width={step === 'upload' ? 560 : 980} closeOnOverlay={false} footer={footer}>
      <div className="ai-steps compact">
        {(['upload', 'match', 'preview'] as Step[]).map((s, i) => (
          <div key={s} className={`ai-step ${step === s ? 'on' : ''} ${['upload', 'match', 'preview'].indexOf(step) > i ? 'done' : ''}`}>
            <span>{i + 1}</span>{['Upload', 'Match columns', 'Check & import'][i]}
          </div>
        ))}
      </div>
      {err && <Banner kind="error">{err}</Banner>}

      {step === 'upload' && (
        <div className="stack-sm">
          <FileUpload accept=".xlsx,.csv,.txt,.dat" onFiles={(fs) => fs[0] && void inspect(fs[0])} label={busy ? 'Reading the file…' : 'Click to choose the file from your machine, or drop it here'} />
          <div className="small muted">Export the attendance log from the machine's software (or copy it from the USB stick) and upload it as it is. No need to change the columns.</div>
          <DeviceExample />
        </div>
      )}

      {step === 'match' && info && (
        <div className="stack-sm">
          <div className="ai-meta">
            <span><FileSpreadsheet size={14} /> <b>{file?.name}</b> · {info.rows.toLocaleString('en-IN')} rows</span>
            {info.preset && <ToneBadge tone="info">Looks like {info.preset}</ToneBadge>}
          </div>
          {info.profiles.length > 0 && (
            <div className="form-2">
              <SelectField label="Use a saved layout" value={profileId} onChange={useProfile} placeholder="No, match the columns below"
                options={info.profiles.map((p) => ({ value: String(p.id), label: p.name }))}
                hint={info.matching_profile_id ? 'Picked because it fits this file.' : 'Layouts you saved on earlier imports.'} />
              <ProfileDelete profiles={info.profiles} onChange={(ps) => setInfo({ ...info, profiles: ps })} />
            </div>
          )}
          <div className="form-3">
            <SelectField label="What the file holds" allowEmpty={false} value={shape} onChange={(v) => { setShape(v as ImportShape); setProfileId(''); }}
              options={[{ value: 'PUNCH_LOG', label: 'Punch log (one row per punch)' }, { value: 'DAILY_SUMMARY', label: 'Daily register (one row per person per day)' }]} />
            <SelectField label="Dates are written as" allowEmpty={false} value={dateOrder} onChange={(v) => { setDateOrder(v as DateOrder); setProfileId(''); }}
              options={[{ value: 'DMY', label: 'Day / month / year (21/11/2026)' }, { value: 'MDY', label: 'Month / day / year (11/21/2026)' }, { value: 'YMD', label: 'Year-month-day (2026-11-21)' }]} />
            <SelectField label="Find people by" allowEmpty={false} value={matchBy} onChange={(v) => { setMatchBy(v as MatchBy); setProfileId(''); }}
              options={[{ value: 'AUTO', label: 'Device ID, then employee code' }, { value: 'DEVICE_ID', label: 'Device ID only' }, { value: 'EMPLOYEE_CODE', label: 'Employee code only' }]} />
          </div>
          <div className="ai-table-wrap">
            <table className="ai-table">
              <thead>
                <tr>{info.headers.map((h, i) => (
                  <th key={i}>
                    <select aria-label={`Column ${h || i + 1} is`} value={fieldOf[h] ?? ''} onChange={(e) => setColumn(h, e.target.value)} className={fieldOf[h] ? 'set' : ''}>
                      <option value="">Ignore</option>
                      {FIELD_ORDER.map((k) => <option key={k} value={k}>{info.fields[k] ?? k}</option>)}
                    </select>
                    <div className="ai-col">{h || `Column ${i + 1}`}</div>
                  </th>
                ))}</tr>
              </thead>
              <tbody>
                {info.sample.map((r, i) => <tr key={i}>{info.headers.map((_, c) => <td key={c}>{String(r[c] ?? '')}</td>)}</tr>)}
              </tbody>
            </table>
          </div>
          <div className="small muted">First {info.sample.length} rows. The dropdown above each column says what it holds. {FIELD_HELP.person}.</div>
          {mapErr && <div className="small text-bad">{mapErr}</div>}
          {!profileId && (
            <div className="form-2">
              <TextField label="Save this layout as (optional)" value={saveName} onChange={setSaveName} maxLength={80} placeholder="e.g. Main gate ZKTeco"
                hint="Next time, files from the same machine are matched for you." />
            </div>
          )}
          <CheckField label="Replace days already marked by hand in the register" checked={overwrite} onChange={setOverwrite} />
          {overwrite && <TextField label="Reason" value={reason} onChange={setReason} maxLength={200} placeholder="e.g. Machine log is the final record for November" required />}
        </div>
      )}

      {step === 'preview' && job && (
        <div className="stack-sm">
          <div className="small muted">
            {a?.date_from && a?.date_to ? <>Dates {fmtDate(a.date_from)} to {fmtDate(a.date_to)} · </> : null}{a?.file_rows ?? job.total_rows} rows in the file{count(a?.bad_rows) ? ` · ${count(a?.bad_rows)} rows could not be read` : ''}. Nothing is saved until you click Import.
          </div>
          <div className="ai-counts">
            <div className="ai-count good"><b>{ready}</b><span>days will be saved</span></div>
            {good.map(([k, n]) => <div key={k} className="ai-count"><b>{n}</b><span>{DAY_ACTIONS[k]?.label ?? k}</span></div>)}
          </div>
          {skipped.length > 0 && (
            <div className="ai-skips">
              <span className="small muted">Skipped:</span>
              {skipped.map(([k, n]) => <ToneBadge key={k} tone={k === 'UNMATCHED' ? 'bad' : 'neutral'}>{DAY_ACTIONS[k]?.label ?? k}: {n}</ToneBadge>)}
            </div>
          )}
          {(a?.draft_payrolls?.length ?? 0) > 0 && <Banner kind="warn">Some of these dates already have a draft payroll. Generate the payroll again after the import.</Banner>}
          {unmatched.length > 0 && (
            <Card>
              <h3 style={{ marginTop: 0 }}>Unknown IDs ({unmatched.length})</h3>
              <p className="small muted">These IDs are not on any employee. Pick the person for each one: the ID is saved as their Device ID, so next time it matches by itself.</p>
              <div className="ai-unknown">
                {unmatched.slice(0, 50).map((u) => (
                  <div key={u.ref} className="ai-unknown-row">
                    <div><b>{u.ref}</b><div className="small muted">{u.name || 'No name in file'} · {u.rows} row{u.rows === 1 ? '' : 's'}</div></div>
                    <EmployeeSelect labelText="Employee" value={links[u.ref] ?? ''} onChange={(v) => setLinks((x) => ({ ...x, [u.ref]: v }))} allowEmpty placeholder="Pick the person" />
                  </div>
                ))}
              </div>
              {unmatched.length > 50 && <div className="small muted">Showing the first 50.</div>}
              {can('employee.update')
                ? <button className="btn" style={{ marginTop: 10 }} disabled={busy || !Object.values(links).some(Boolean)} onClick={() => void saveLinks()}>Save IDs and check again</button>
                : <div className="small muted">You need permission to edit employees to save Device IDs.</div>}
            </Card>
          )}
          <div className="ai-table-wrap">
            <table className="ai-table days">
              <thead><tr><th>Employee</th><th>Date</th><th>In</th><th>Out</th><th>Punches</th><th>What happens</th></tr></thead>
              <tbody>
                {(job.days ?? []).map((d, i) => (
                  <tr key={i}>
                    <td><b>{d.name || '—'}</b><div className="small muted">{d.employee_code ?? ''}</div></td>
                    <td>{fmtDate(d.date)}</td><td>{tm(d.in, d.date)}</td><td>{tm(d.out, d.date)}</td><td>{d.punches ?? '—'}</td>
                    <td><ToneBadge tone={DAY_ACTIONS[d.action]?.good ? 'good' : 'neutral'}>{DAY_ACTIONS[d.action]?.label ?? d.action}</ToneBadge>{d.reason_label && <div className="small muted">{d.reason_label}</div>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {(job.days?.length ?? 0) >= 300 && <div className="small muted">Showing the first 300 days.</div>}
        </div>
      )}
    </Modal>
  );
}

function ProfileDelete({ profiles, onChange }: { profiles: InspectResult['profiles']; onChange: (p: InspectResult['profiles']) => void }) {
  const toast = useToast();
  const confirm = useConfirm();
  const [id, setId] = useState('');
  async function del() {
    const p = profiles.find((x) => String(x.id) === id); if (!p) return;
    if (!(await confirm({ title: 'Delete saved layout', message: `Delete “${p.name}”? Past imports are not affected.`, confirmText: 'Delete', danger: true }))) return;
    const r = await svc.profileDelete(p.id); toast.result(r);
    if (r.ok && r.data) { onChange(r.data); setId(''); }
  }
  return (
    <div className="ai-prof-del">
      <SelectField label="Manage saved layouts" value={id} onChange={setId} placeholder="Pick a layout" options={profiles.map((p) => ({ value: String(p.id), label: p.name }))} />
      <button className="btn" disabled={!id} onClick={() => void del()} aria-label="Delete layout"><Trash2 size={15} /></button>
    </div>
  );
}

// ---------------------------------------------------------------- one past import
function JobDialog({ id, onClose, onUndo, onResult }: { id: number; onClose: () => void; onUndo: (j: AttendanceImportJob) => void; onResult: (id: number) => void }) {
  const q = useApi(() => svc.jobDetail(id), [id]);
  const j = q.data;
  const s = j?.attendance?.summary ?? {};
  useEffect(() => {
    if (!j || !['QUEUED', 'RUNNING'].includes(j.status)) return undefined;
    const t = window.setTimeout(() => q.reload(), 3000);
    return () => window.clearTimeout(t);
  }, [j]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Modal open title={j ? `Import #${j.id}: ${j.file_name}` : 'Import'} onClose={onClose} width={760}
      footer={<>
        {j && (j.status === 'DONE' || j.status === 'UNDONE') && <button className="btn" onClick={() => onResult(j.id)}><Download size={15} /> Result file</button>}
        {j && j.status === 'DONE' && <button className="btn btn-danger" onClick={() => onUndo(j)}><RotateCcw size={15} /> Undo import</button>}
        <button className="btn btn-primary" onClick={onClose}>Close</button>
      </>}>
      <Async loading={q.loading} error={q.error} hasData={!!j} onRetry={q.retry}>
        {j && (
          <div className="stack-sm">
            <div className="ai-meta">
              <ToneBadge tone={STATUS_TONE[j.status] ?? 'neutral'}>{j.status_label}</ToneBadge>
              <span className="small muted">{fmtDateTime(j.created_at)} · {j.created_by_name ?? ''}</span>
            </div>
            {j.error && <Banner kind="error">{j.error}</Banner>}
            <div className="ai-counts">
              <div className="ai-count good"><b>{j.status === 'PREVIEW' ? j.valid_rows : j.done_rows}</b><span>{j.status === 'PREVIEW' ? 'days ready' : 'days imported'}</span></div>
              {Object.entries(s).filter(([, n]) => n > 0).map(([k, n]) => <div key={k} className="ai-count"><b>{n}</b><span>{DAY_ACTIONS[k]?.label ?? k}</span></div>)}
            </div>
            {(j.days?.length ?? 0) > 0 && (
              <div className="ai-table-wrap">
                <table className="ai-table days">
                  <thead><tr><th>Employee</th><th>Date</th><th>In</th><th>Out</th><th>What happened</th></tr></thead>
                  <tbody>{j.days!.slice(0, 100).map((d, i) => (
                    <tr key={i}><td><b>{d.name || '—'}</b><div className="small muted">{d.employee_code ?? ''}</div></td><td>{fmtDate(d.date)}</td><td>{tm(d.in, d.date)}</td><td>{tm(d.out, d.date)}</td>
                      <td>{DAY_ACTIONS[d.action]?.label ?? d.action}{d.reason_label && <div className="small muted">{d.reason_label}</div>}</td></tr>
                  ))}</tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </Async>
    </Modal>
  );
}

/* ---------- batch 67: "See an example" for device files, like the other imports ---------- */
const DEVICE_EXAMPLES: { id: string; title: string; what: string; headers: string[]; rows: string[][] }[] = [
  { id: 'punch-log', title: 'Punch log (one row per punch)', what: 'What most fingerprint and face machines give. Every in and out is its own row; the first punch of the day becomes the check in and the last one the check out.',
    headers: ['Device ID', 'Name', 'Date time', 'In/Out'],
    rows: [['101', 'Ramesh Patil', '21/12/2026 09:02', 'IN'], ['101', 'Ramesh Patil', '21/12/2026 13:30', 'OUT'], ['101', 'Ramesh Patil', '21/12/2026 18:11', 'OUT'], ['102', 'Sneha Kulkarni', '21/12/2026 09:47', 'IN'], ['102', 'Sneha Kulkarni', '21/12/2026 17:55', 'OUT']] },
  { id: 'daily-register', title: 'Daily register (one row per person per day)', what: 'A summary from the machine’s software or a hand register. Give the in and out times, or only a status (P, A or HD) for days without times.',
    headers: ['Employee code', 'Name', 'Date', 'In time', 'Out time', 'Status'],
    rows: [['E101', 'Ramesh Patil', '21/12/2026', '09:02', '18:11', ''], ['E102', 'Sneha Kulkarni', '21/12/2026', '09:47', '17:55', ''], ['E103', 'Amit Shah', '21/12/2026', '', '', 'A'], ['E104', 'Priya Nair', '21/12/2026', '', '', 'HD']] },
];
const DEVICE_TIPS = [
  'Columns can have any names and any order: after the upload you say which column is which, and you can save that layout for the next file from the same machine.',
  'People are found by their device ID (set on the employee profile) or their employee code.',
  'Dates like 21/12/2026, 12/21/2026 or 2026-12-21 all work; you pick the order on the next step. Times can be 09:02, 9:02 AM or 21:30.',
  'Excel (.xlsx), CSV and the machine’s text files (.txt, .dat) are read. Rows that cannot be read are listed and skipped, and nothing is saved until you click Import.',
  'Night shifts: a punch after midnight counts on the day the shift started.',
];
function DeviceExample() {
  const [pick, setPick] = useState(DEVICE_EXAMPLES[0].id);
  const ex = DEVICE_EXAMPLES.find((e) => e.id === pick) ?? DEVICE_EXAMPLES[0];
  const csv = () => {
    const cell = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
    const text = [ex.headers, ...ex.rows].map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n';
    downloadBlob(new Blob(['\ufeff' + text], { type: 'text/csv;charset=utf-8' }), `attendance-${ex.id}-example.csv`);
  };
  return (
    <details className="imp-example">
      <summary>See an example</summary>
      <div className="imp-example-body">
        <div className="seg" role="tablist" aria-label="Kind of file">
          {DEVICE_EXAMPLES.map((e) => <button key={e.id} type="button" role="tab" aria-selected={pick === e.id} className={pick === e.id ? 'active' : ''} onClick={() => setPick(e.id)}>{e.title}</button>)}
        </div>
        <div className="small muted">{ex.what}</div>
        <div className="table-wrap imp-table"><table className="table">
          <thead><tr>{ex.headers.map((h) => <th key={h}>{h}</th>)}</tr></thead>
          <tbody>{ex.rows.map((r, i) => <tr key={i}>{r.map((v, j) => <td key={j}>{v || <span className="muted">—</span>}</td>)}</tr>)}</tbody>
        </table></div>
        <ul className="imp-tips">{DEVICE_TIPS.map((t) => <li key={t}>{t}</li>)}</ul>
        <button type="button" className="btn btn-sm" onClick={csv}><Download size={14} /> Download example CSV</button>
      </div>
    </details>
  );
}
