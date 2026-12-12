import { useRef, useState } from 'react';
import { CircleAlert, CircleCheck, Download, FileSpreadsheet, Upload } from 'lucide-react';
import { saveBlob } from '../core/http';
import { useToast } from '../components/toast';
import { Badge, Field, Modal, Seg, Spinner, Switch } from '../components/ui';
import * as api from '../services/api';
import type { ImportResult, State } from '../services/models';

const PARTS = [{ id: 'states', label: 'States' }, { id: 'districts', label: 'Districts' }, { id: 'talukas', label: 'Talukas' }, { id: 'pincodes', label: 'Post offices' }];

/** Batch 43: download the location master as Excel (chosen parts, optional state) or all-India CSV. */
export function ExportDialog({ states, onClose }: { states: State[]; onClose: () => void }) {
  const toast = useToast();
  const [mode, setMode] = useState<'xlsx' | 'csv'>('xlsx');
  const [parts, setParts] = useState<string[]>(['states', 'districts', 'talukas', 'pincodes']);
  const [stateId, setStateId] = useState<number | null>(null);
  const [inactive, setInactive] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const toggle = (p: string) => setParts((x) => (x.includes(p) ? x.filter((y) => y !== p) : [...x, p]));
  const go = async () => {
    setBusy(true); setErr('');
    const body = mode === 'csv'
      ? { format: 'csv', part: 'pincodes', ...(stateId ? { state_id: stateId } : {}), ...(inactive ? { include_inactive: true } : {}) }
      : { format: 'xlsx', parts, ...(stateId ? { state_id: stateId } : {}), ...(inactive ? { include_inactive: true } : {}) };
    const r = await api.locExport(body);
    setBusy(false);
    if (!r.ok || !r.data) { setErr(r.message); return; }
    saveBlob(r.data.blob, r.data.filename);
    toast(true, `Downloaded ${r.data.filename}.`);
    onClose();
  };
  return (
    <Modal open onClose={onClose} title="Export Locations" icon={<Download />}
      footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn primary" disabled={busy || (mode === 'xlsx' && !parts.length)} onClick={go}>{busy ? <Spinner /> : <Download />}Download</button></>}>
      <div className="stack" style={{ gap: 14 }}>
        <Seg value={mode} onChange={setMode} items={[{ id: 'xlsx', label: 'Excel workbook' }, { id: 'csv', label: 'Whole India (CSV)' }]} />
        {mode === 'xlsx' ? (
          <Field label="Sheets" hint="Excel holds up to 50,000 post offices. For more, pick a state or use CSV.">
            <div className="chips">{PARTS.map((p) => <button key={p.id} type="button" className={`chip ${parts.includes(p.id) ? 'on' : ''}`} onClick={() => toggle(p.id)}>{p.label}</button>)}</div>
          </Field>
        ) : <div className="alert info"><FileSpreadsheet />One CSV with every post office (about 1.65 lakh rows). It opens in Excel and can be edited and imported back.</div>}
        <Field label="State" hint="Empty = all states">
          <select className="select" value={stateId ?? ''} onChange={(e) => setStateId(Number(e.target.value) || null)}>
            <option value="">All states</option>{states.map((s) => <option key={s.id} value={s.id}>{s.state_name}</option>)}
          </select>
        </Field>
        <Switch checked={inactive} onChange={setInactive} label="Include deactivated rows" />
        {err && <div className="alert bad"><CircleAlert />{err}</div>}
      </div>
    </Modal>
  );
}

/** Batch 43: upload an edited export. First a preview (nothing saved), then Save sends the same file with confirm. */
export function ImportDialog({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const ref = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [res, setRes] = useState<ImportResult | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const run = async (confirm: boolean) => {
    if (!file) return;
    setBusy(true); setErr('');
    const r = await api.locImport(file, confirm);
    setBusy(false);
    if (!r.ok || !r.data) { if (r.data) setRes(r.data); else setErr(r.message); return; }
    setRes(r.data);
    if (confirm && r.data.applied) { toast(true, r.message || 'Import saved.'); onDone(); }
  };
  const pick = (f: File | null) => { setFile(f); setRes(null); setErr(''); };
  const totals = res ? Object.values(res.counts).reduce((a, c) => ({ created: a.created + c.created, updated: a.updated + c.updated, unchanged: a.unchanged + c.unchanged }), { created: 0, updated: 0, unchanged: 0 }) : null;
  const canSave = !!res && !res.applied && res.errors_total === 0 && !!totals && totals.created + totals.updated > 0;
  return (
    <Modal open wide onClose={onClose} title="Import Corrections" icon={<Upload />}
      footer={<>
        <button className="btn" onClick={onClose}>{res?.applied ? 'Close' : 'Cancel'}</button>
        {!res?.applied && (!res
          ? <button className="btn primary" disabled={!file || busy} onClick={() => run(false)}>{busy && <Spinner />}Check File</button>
          : <button className="btn primary" disabled={!canSave || busy} onClick={() => run(true)} title={res.errors_total ? 'Fix the errors in the file first' : undefined}>{busy && <Spinner />}Save Changes</button>)}
      </>}>
      <div className="stack" style={{ gap: 14 }}>
        <div className="alert info"><FileSpreadsheet /><div>Upload a file in the <b>export layout</b> (.xlsx or .csv). A row with an id updates that row; a blank id adds a new row. <b>Nothing is ever deleted.</b> Up to 5,000 rows per upload, so send only the rows you changed.</div></div>
        <div className="row">
          <input ref={ref} type="file" accept=".xlsx,.csv" hidden onChange={(e) => pick(e.target.files?.[0] ?? null)} />
          <button className="btn" onClick={() => ref.current?.click()}><Upload />{file ? 'Choose Another File' : 'Choose File'}</button>
          {file && <span className="cell-main">{file.name}</span>}
        </div>
        {err && <div className="alert bad"><CircleAlert />{err}</div>}
        {res && (
          <>
            {res.applied ? <div className="alert ok"><CircleCheck />Saved. {totals?.created} added, {totals?.updated} updated.</div>
              : res.errors_total ? <div className="alert bad"><CircleAlert />{res.errors_total} error(s) found. Nothing can be saved until the file is fixed and checked again.</div>
              : totals && totals.created + totals.updated === 0 ? <div className="alert warn"><CircleAlert />No changes found in this file.</div>
              : <div className="alert ok"><CircleCheck />File looks good. Press Save Changes to apply it. Nothing has been saved yet.</div>}
            <div className="table-wrap" style={{ border: '1px solid var(--line)', borderRadius: 10 }}>
              <table className="table">
                <thead><tr><th>Sheet</th><th className="num">Added</th><th className="num">Updated</th><th className="num">Unchanged</th><th className="num">Errors</th></tr></thead>
                <tbody>{Object.entries(res.counts).map(([k, c]) => (
                  <tr key={k}><td className="cell-main">{PARTS.find((p) => p.id === k)?.label ?? k}</td><td className="num">{c.created}</td><td className="num">{c.updated}</td><td className="num">{c.unchanged}</td>
                    <td className="num">{c.errors ? <Badge tone="red">{c.errors}</Badge> : 0}</td></tr>
                ))}</tbody>
              </table>
            </div>
            {res.errors.length > 0 && (
              <div>
                <div className="section-title" style={{ marginBottom: 8 }}>Errors{res.errors_total > res.errors.length ? ` (first ${res.errors.length} of ${res.errors_total})` : ''}</div>
                <div className="table-wrap" style={{ maxHeight: 240, overflowY: 'auto', border: '1px solid var(--line)', borderRadius: 10 }}>
                  <table className="table"><thead><tr><th>Sheet</th><th>Row</th><th>Column</th><th>Problem</th></tr></thead>
                    <tbody>{res.errors.map((e, i) => <tr key={i}><td>{e.sheet}</td><td className="mono">{e.row}</td><td className="mono">{e.field}</td><td style={{ color: 'var(--red)' }}>{e.message}</td></tr>)}</tbody></table>
                </div>
              </div>
            )}
            {res.changes.length > 0 && (
              <div>
                <div className="section-title" style={{ marginBottom: 8 }}>Changes{res.changes_total > res.changes.length ? ` (first ${res.changes.length} of ${res.changes_total})` : ''}</div>
                <div className="table-wrap" style={{ maxHeight: 240, overflowY: 'auto', border: '1px solid var(--line)', borderRadius: 10 }}>
                  <table className="table"><thead><tr><th>Sheet</th><th>Row</th><th>Action</th><th>Name</th><th>Fields</th></tr></thead>
                    <tbody>{res.changes.map((c, i) => <tr key={i}><td>{c.sheet}</td><td className="mono">{c.row}</td>
                      <td><Badge tone={c.action === 'create' || c.action === 'created' ? 'green' : 'blue'}>{c.action === 'create' || c.action === 'created' ? 'Add' : 'Update'}</Badge></td>
                      <td className="cell-main">{c.name}</td><td className="cell-sub">{(c.fields ?? []).join(', ') || '–'}</td></tr>)}</tbody></table>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </Modal>
  );
}
