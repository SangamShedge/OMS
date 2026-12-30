import { useEffect, useRef, useState } from 'react';
import { Download, FileSpreadsheet, RotateCcw, X } from 'lucide-react';
import { Modal } from '../../components/Modal';
import { Banner } from '../../components/Page';
import { CheckField } from '../../components/Field';
import { FileUpload } from '../../components/FileUpload';
import { ToneBadge } from '../../components/Badge';
import type { Tone } from '../../components/Badge';
import { useToast } from '../../components/Toast';
import { useAuth } from '../../core/auth';
import { explain } from '../../core/helpers';
import { downloadBlob } from '../../core/xlsx';
import { fmtDateTime } from '../../core/format';
import { ACTIVE_IMPORT, IMPORT_KINDS } from '../../models/imports';
import type { ImportJobDetail, ImportKind, ImportStatus, ImportUndo } from '../../models/imports';
import { useConfirm } from '../../components/ConfirmDialog';
import * as svc from '../../services/imports';
import { IMPORT_EXAMPLES, exampleCsv } from './examples';
import './imports.css';

export const IMPORT_TONE: Record<ImportStatus, Tone> = { PREVIEW: 'info', QUEUED: 'pending', RUNNING: 'pending', DONE: 'good', FAILED: 'bad', CANCELLED: 'neutral', UNDONE: 'neutral' };
const MAX_MB = 5;

/**
 * One import flow for every kind (batch 51):
 *  1. download the template, choose the file (and for employees: create logins)
 *  2. preview: ready rows, rows with errors (row, name, column: message), ignored columns -> Import N rows / Upload again / Cancel
 *  3. progress (checked every 3 s while queued or running), then done / failed counts and the result file
 * Open with `kind` to start a new import, or with `jobId` to look at one (from Import history or a notification).
 */
export function ImportDialog({ kind: startKind, jobId, onClose, onFinished }: { kind?: ImportKind; jobId?: number; onClose: () => void; onFinished?: () => void }) {
  const toast = useToast();
  const { can } = useAuth();
  const [job, setJob] = useState<ImportJobDetail | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [logins, setLogins] = useState(false);
  const [busy, setBusy] = useState<'' | 'template' | 'preview' | 'confirm' | 'cancel' | 'result' | 'undo'>('');
  const [undone, setUndone] = useState<ImportUndo | null>(null);
  const confirmBox = useConfirm();
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(!!jobId);
  const finished = useRef(false);
  const kind: ImportKind = job?.kind ?? startKind ?? 'EMPLOYEES';
  const meta = IMPORT_KINDS[kind];

  useEffect(() => {
    if (!jobId) return;
    void svc.importDetail(jobId).then((r) => { setLoading(false); if (r.ok && r.data) setJob(r.data); else setErr(explain(r)); });
  }, [jobId]);

  // While the job runs, check every 3 seconds.
  const running = !!job && ACTIVE_IMPORT.includes(job.status);
  useEffect(() => {
    if (!running || !job) return undefined;
    const t = window.setInterval(async () => {
      const r = await svc.importDetail(job.id);
      if (r.ok && r.data) {
        setJob(r.data);
        if (!ACTIVE_IMPORT.includes(r.data.status) && !finished.current) { finished.current = true; onFinished?.(); }
      }
    }, 3000);
    return () => window.clearInterval(t);
  }, [running, job?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  async function template() {
    setBusy('template'); const r = await svc.importTemplate(kind); setBusy('');
    if (r.ok && r.data) downloadBlob(r.data.blob, r.data.filename); else toast.err(explain(r));
  }
  async function preview() {
    if (!file) return;
    if (file.size > MAX_MB * 1024 * 1024) { setErr(`The file is larger than ${MAX_MB} MB.`); return; }
    setBusy('preview'); setErr('');
    const r = await svc.importPreview(kind, file, logins);
    setBusy('');
    if (!r.ok || !r.data) { setErr(explain(r)); return; }
    setJob(r.data);
  }
  async function confirm() {
    if (!job) return;
    setBusy('confirm'); setErr('');
    const r = await svc.importConfirm(job.id);
    setBusy('');
    if (!r.ok || !r.data) { setErr(explain(r)); return; }
    finished.current = false;
    setJob({ ...job, ...r.data });
    toast.ok('Import started. You can close this window; you will be notified when it finishes.');
  }
  async function cancel(thenReset: boolean) {
    if (job?.status === 'PREVIEW') { setBusy('cancel'); await svc.importCancel(job.id); setBusy(''); }
    if (thenReset) { setJob(null); setFile(null); setErr(''); } else onClose();
  }
  /** batch 66: expense imports can be undone once finished (expenses changed afterwards or with documents stay). */
  async function undo() {
    if (!job) return;
    const okGo = await confirmBox({ title: 'Undo this import?', message: `The ${job.done_rows} expense${job.done_rows === 1 ? '' : 's'} from this file are deleted. Expenses someone changed afterwards, or with documents attached, are kept.`, confirmText: 'Undo import', danger: true });
    if (!okGo) return;
    setBusy('undo'); const r = await svc.importUndo(job.id); setBusy('');
    if (!r.ok || !r.data) { toast.err(explain(r)); return; }
    setUndone(r.data.undo); setJob({ ...job, ...r.data }); toast.ok(r.message || 'Import undone.'); onFinished?.();
  }
  async function resultFile() {
    if (!job) return;
    setBusy('result'); const r = await svc.importResultFile(job.id); setBusy('');
    if (r.ok && r.data) downloadBlob(r.data.blob, r.data.filename); else toast.err(explain(r));
  }

  const step = !job ? 1 : job.status === 'PREVIEW' ? 2 : 3;
  const footer = step === 1 ? (
    <><button className="btn" onClick={onClose}>Cancel</button>
      <button className="btn btn-primary" disabled={!file || !!busy} onClick={() => void preview()}><Download size={15} /> {busy === 'preview' ? 'Checking…' : 'Check file'}</button></>
  ) : step === 2 ? (
    <><button className="btn" disabled={!!busy} onClick={() => void cancel(false)}>Cancel</button>
      <button className="btn" disabled={!!busy} onClick={() => void cancel(true)}><RotateCcw size={15} /> Upload again</button>
      <button className="btn btn-primary" disabled={!job!.valid_rows || !!busy} onClick={() => void confirm()}>{busy === 'confirm' ? 'Starting…' : `Import ${job!.valid_rows} ${job!.valid_rows === 1 ? 'row' : 'rows'}`}</button></>
  ) : (
    <>{kind === 'EXPENSES' && job?.status === 'DONE' && can('expense.manage') && <button className="btn" disabled={!!busy} onClick={() => void undo()}><RotateCcw size={15} /> {busy === 'undo' ? 'Undoing…' : 'Undo import'}</button>}
      {!running && <button className="btn" disabled={!!busy} onClick={() => void resultFile()}><Download size={15} /> {busy === 'result' ? 'Downloading…' : 'Download result'}</button>}
      <button className="btn btn-primary" onClick={onClose}>{running ? 'Close (keeps running)' : 'Done'}</button></>
  );

  return (
    <Modal open title={meta.title} onClose={onClose} width={step === 1 ? 600 : 760} footer={loading ? undefined : footer} closeOnOverlay={step === 1}>
      {loading ? <div className="muted">Loading…</div> : (
        <div className="stack-sm imp">
          <ol className="imp-steps" aria-label="Steps">
            {['Choose file', 'Check rows', 'Import'].map((t, i) => <li key={t} className={step === i + 1 ? 'on' : step > i + 1 ? 'done' : ''}>{t}</li>)}
          </ol>
          {err && <div className="err" role="alert">{err}</div>}

          {step === 1 && (
            <>
              <div className="imp-template">
                <FileSpreadsheet size={22} aria-hidden="true" />
                <div><b>1. Download the template</b><div className="small muted">Fill the “Data” sheet. The “Help” sheet explains every column with an example; “Lists” has the allowed values.</div></div>
                <button className="btn" disabled={busy === 'template'} onClick={() => void template()}><Download size={15} /> {busy === 'template' ? 'Downloading…' : 'Template'}</button>
              </div>
              {meta.note && <Banner>{meta.note}</Banner>}
              <Example kind={kind} />
              <div><b>2. Upload the filled file</b><div className="small muted">Excel (.xlsx) or CSV, up to 2,000 rows and {MAX_MB} MB. Nothing is saved until you confirm.</div></div>
              {file ? (
                <div className="imp-file"><FileSpreadsheet size={18} aria-hidden="true" /><span>{file.name}</span><small className="muted">{(file.size / 1024).toFixed(0)} KB</small>
                  <button className="icon-btn" aria-label="Remove file" onClick={() => setFile(null)}><X size={16} /></button></div>
              ) : <FileUpload accept=".xlsx,.csv" label="Choose the file, or drop it here" onFiles={(f) => { setFile(f[0] ?? null); setErr(''); }} />}
              {kind === 'EMPLOYEES' && can('employee.create_user') && (
                <CheckField label="Create logins and email them" checked={logins} onChange={setLogins}
                  hint="Each new employee gets a login and a welcome email with a temporary password. Rows without an email then become errors." />
              )}
            </>
          )}

          {step >= 2 && job && <JobView job={job} />}
          {undone && (
            <Banner kind={undone.skipped.length ? 'warn' : 'success'}>
              {undone.undone} expense{undone.undone === 1 ? '' : 's'} removed.{undone.skipped.length > 0 && <> Kept {undone.skipped.length}: {undone.skipped.slice(0, 8).map((s) => `${s.expense_number} (${s.reason.replace(/\.$/, '').toLowerCase()})`).join(', ')}{undone.skipped.length > 8 ? '…' : ''}.</>}
            </Banner>
          )}
        </div>
      )}
    </Modal>
  );
}

function JobView({ job }: { job: ImportJobDetail }) {
  const preview = job.status === 'PREVIEW';
  const running = ACTIVE_IMPORT.includes(job.status);
  const doneCount = job.done_rows + job.failed_rows;
  const pct = job.valid_rows ? Math.round((doneCount / job.valid_rows) * 100) : 0;
  const failed = job.results.filter((r) => r.status !== 'DONE');
  return (
    <>
      <div className="imp-head">
        <span className="imp-name"><FileSpreadsheet size={16} aria-hidden="true" />{job.file_name}</span>
        <ToneBadge tone={IMPORT_TONE[job.status]}>{job.status_label}</ToneBadge>
        {job.create_logins && <ToneBadge tone="info">Logins emailed</ToneBadge>}
      </div>
      <div className="imp-tiles">
        <div><span>Rows in file</span><b>{job.total_rows}</b></div>
        <div className="good"><span>{preview ? 'Ready' : 'Imported'}</span><b>{preview ? job.valid_rows : job.done_rows}</b></div>
        <div className={job.error_rows || job.failed_rows ? 'bad' : ''}><span>{preview ? 'With errors' : 'Failed or skipped'}</span><b>{preview ? job.error_rows : job.failed_rows + job.error_rows}</b></div>
      </div>
      {job.ignored_columns.length > 0 && <Banner kind="warn">These columns were not recognised and are ignored: {job.ignored_columns.join(', ')}.</Banner>}
      {running && (
        <div className="imp-progress" aria-live="polite">
          <div className="small">{job.status === 'QUEUED' ? 'Waiting to start…' : `Importing… ${doneCount} of ${job.valid_rows}`}</div>
          <div className="imp-bar"><span style={{ width: `${job.status === 'QUEUED' ? 3 : Math.max(3, pct)}%` }} /></div>
          <div className="small muted">You can close this window; the import keeps running and you get a notification when it finishes.</div>
        </div>
      )}
      {job.status === 'FAILED' && job.error && <Banner kind="error">{job.error}</Banner>}
      {job.status === 'DONE' && <div className="small muted">Finished {fmtDateTime(job.finished_at)}. The result file lists every row with what happened to it.</div>}

      {preview && job.valid_rows === 0 && <Banner kind="error">No row can be imported. Fix the errors below in your file and upload it again.</Banner>}
      {job.errors.length > 0 && (
        <section>
          <h4 className="imp-h">Rows with errors {preview ? '(they will be skipped)' : ''}</h4>
          <div className="table-wrap imp-table"><table className="table"><thead><tr><th>Row</th><th>Name</th><th>Problem</th></tr></thead>
            <tbody>{job.errors.map((e) => (
              <tr key={e.row}><td>{e.row}</td><td>{e.label || '—'}</td>
                <td>{Object.entries(e.errors).map(([col, msgs]) => <div key={col}><b>{col}</b>: {msgs.join(' ')}</div>)}</td></tr>
            ))}</tbody></table></div>
          {job.error_rows > job.errors.length && <div className="small muted">Showing the first {job.errors.length} of {job.error_rows}.</div>}
        </section>
      )}
      {preview && job.sample.length > 0 && (
        <section>
          <h4 className="imp-h">First rows ready to import</h4>
          <div className="table-wrap imp-table"><table className="table"><thead><tr><th>Row</th><th>Name</th><th>Details</th></tr></thead>
            <tbody>{job.sample.map((s) => (
              <tr key={s.row}><td>{s.row}</td><td>{s.label}</td>
                <td className="small muted">{Object.entries(s.data).filter(([, v]) => v !== null && v !== '' && typeof v !== 'object').slice(0, 5).map(([k, v]) => `${k.replace(/_/g, ' ')}: ${String(v)}`).join(' · ')}</td></tr>
            ))}</tbody></table></div>
        </section>
      )}
      {!preview && !running && failed.length > 0 && (
        <section>
          <h4 className="imp-h">Rows not imported</h4>
          <div className="table-wrap imp-table"><table className="table"><thead><tr><th>Row</th><th>Name</th><th>Result</th></tr></thead>
            <tbody>{failed.slice(0, 200).map((r) => (
              <tr key={r.row}><td>{r.row}</td><td>{r.label}</td><td><ToneBadge tone={r.status === 'FAILED' ? 'bad' : 'neutral'}>{r.status === 'FAILED' ? 'Failed' : 'Skipped'}</ToneBadge> {r.message}</td></tr>
            ))}</tbody></table></div>
        </section>
      )}
    </>
  );
}

/** "See an example": 2-3 filled rows for this import, the main rules, and a filled sample CSV to start from. */
function Example({ kind }: { kind: ImportKind }) {
  const ex = IMPORT_EXAMPLES[kind];
  return (
    <details className="imp-example">
      <summary>See an example</summary>
      <div className="imp-example-body">
        <div className="table-wrap imp-table"><table className="table">
          <thead><tr>{ex.headers.map((h) => <th key={h}>{h}</th>)}</tr></thead>
          <tbody>{ex.rows.map((r, i) => <tr key={i}>{r.map((v, j) => <td key={j}>{v || <span className="muted">—</span>}</td>)}</tr>)}</tbody>
        </table></div>
        <ul className="imp-tips">{ex.tips.map((t) => <li key={t}>{t}</li>)}</ul>
        <button type="button" className="btn btn-sm" onClick={() => downloadBlob(exampleCsv(kind), `${kind.toLowerCase()}-example.csv`)}><Download size={14} /> Download example CSV</button>
      </div>
    </details>
  );
}
