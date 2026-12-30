import { useMemo, useState } from 'react';
import { branchList } from '../../services/accounts';
import { format, parseISO } from 'date-fns';
import { Download, Pencil, Plus, Power } from 'lucide-react';
import { PageHeader, Card, Banner } from '../../components/Page';
import { Async } from '../../components/EmptyState';
import { DataTable } from '../../components/DataTable';
import { FilterBar, FilterSelect, SearchBox } from '../../components/FilterBar';
import { ToneBadge } from '../../components/Badge';
import { Modal } from '../../components/Modal';
import { DateField, SelectField, TextField, Toggle } from '../../components/Field';
import { FileUpload } from '../../components/FileUpload';
import { useToast } from '../../components/Toast';
import { useConfirm } from '../../components/ConfirmDialog';
import { useAuth } from '../../core/auth';
import { useApi } from '../../core/useApi';
import { fieldErrors } from '../../core/helpers';
import { fmtDate } from '../../core/format';
import { buildXlsx, downloadBlob } from '../../core/xlsx';
import { readXlsx } from '../../core/xlsxRead';
import '../imports/imports.css';
import type { FieldErrors } from '../../models/common';
import { HOLIDAY_TYPES } from '../../models/calendar';
import type { Holiday, ImportRowError } from '../../models/calendar';
import * as svc from '../../services/calendar';
import './calendar.css';

const thisYear = new Date().getFullYear();
const YEARS = [thisYear - 1, thisYear, thisYear + 1];
const blank = { date: '', name: '', type: 'PUBLIC', pay: 'PAID', optional: false, description: '' };

export default function Holidays() {
  const { can } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const canEdit = can('calendar.manage');
  const [year, setYear] = useState(String(thisYear));
  const [search, setSearch] = useState('');
  const [type, setType] = useState('');
  const list = useApi(() => svc.holidayList({ date_from: `${year}-01-01`, date_to: `${year}-12-31`, search: search || undefined }), [year, search]);
  const rows = useMemo(() => (list.data ?? []).filter((h) => !type || h.holiday_type === type).sort((a, b) => a.date.localeCompare(b.date)), [list.data, type]);

  const branches = useApi(() => branchList({ is_active: true }), []);
  const [branchIds, setBranchIds] = useState<number[]>([]);
  const [edit, setEdit] = useState<Holiday | 'new' | null>(null);
  const [f, setF] = useState(blank);
  const [errs, setErrs] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof typeof blank>(k: K) => (v: (typeof blank)[K]) => setF((p) => ({ ...p, [k]: v }));

  const [imp, setImp] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [rowErrs, setRowErrs] = useState<ImportRowError[]>([]);
  const [impMsg, setImpMsg] = useState('');
  const [check, setCheck] = useState<HolidayCheck | null>(null); // batch 66: rows read in the browser before import
  const [reading, setReading] = useState(false);
  async function pick(fl: File | null) {
    setFile(fl); setRowErrs([]); setImpMsg(''); setCheck(null);
    if (!fl) return;
    setReading(true);
    try { setCheck(await checkHolidayFile(fl)); } catch (e) { setImpMsg(e instanceof Error ? e.message : 'The file could not be read.'); }
    setReading(false);
  }

  function open(h: Holiday | 'new') {
    setEdit(h); setErrs({});
    setBranchIds(h === 'new' ? [] : (h.branches ?? []).map((b) => b.id));
    setF(h === 'new' ? { ...blank, date: `${year}-01-01` } : { date: h.date, name: h.name, type: h.holiday_type, pay: h.pay_type, optional: h.is_optional, description: h.description ?? '' });
  }
  async function save() {
    const e: FieldErrors = {};
    if (!f.date) e.date = 'Choose a date.';
    if (!f.name.trim()) e.name = 'Name is required.';
    setErrs(e); if (Object.keys(e).length) return;
    const body = { date: f.date, name: f.name.trim(), holiday_type: f.type, pay_type: f.pay, is_optional: f.optional, description: f.description.trim(), branch_ids: branchIds };
    setBusy(true);
    const r = edit === 'new' ? await svc.holidayCreate(body) : await svc.holidayUpdate((edit as Holiday).id, body);
    setBusy(false);
    if (!r.ok) { setErrs(fieldErrors(r)); toast.result(r); return; }
    toast.result(r); setEdit(null); list.reload();
  }
  async function deactivate(h: Holiday) {
    if (!(await confirm({
      title: 'Remove holiday',
      message: `Remove "${h.name}" (${fmtDate(h.date)})? Note: the date stays reserved, so another holiday cannot be added on ${fmtDate(h.date)} later. If the date or name is just wrong, use Edit instead.`,
      confirmText: 'Remove', danger: true,
    }))) return;
    const r = await svc.holidayDeactivate(h.id);
    toast.result(r); if (r.ok) list.reload();
  }
  function template() {
    downloadBlob(buildXlsx([
      ['date', 'name', 'holiday_type', 'pay_type', 'is_optional', 'description'],
      [`${thisYear}-01-26`, 'Republic Day', 'NATIONAL', 'PAID', 'NO', ''],
      [`${thisYear}-11-01`, 'Company foundation day', 'COMPANY', 'PAID', 'YES', 'Optional for everyone'],
    ], 'Holidays'), 'holidays-template.xlsx');
  }
  async function runImport() {
    if (!file) { setImpMsg('Choose an .xlsx file first.'); return; }
    setBusy(true); setRowErrs([]); setImpMsg('');
    const r = await svc.holidayImport(file);
    setBusy(false);
    if (r.ok) { toast.result(r); setImp(false); setFile(null); list.reload(); return; }
    // all or nothing: the backend lists the bad rows
    const raw = r.raw.errors;
    if (Array.isArray(raw)) setRowErrs(raw as ImportRowError[]);
    setImpMsg(r.message); // shown in the dialog with the row list, so no extra popup
  }

  return (
    <div className="cal-page">
      <PageHeader title="Holidays" subtitle="Days off for everyone in the organization."
        actions={canEdit ? <>
          <button className="btn" onClick={() => { setImp(true); setFile(null); setRowErrs([]); setImpMsg(''); setCheck(null); }}><Download size={16} /> Import Excel</button>
          <button className="btn btn-primary" onClick={() => open('new')}><Plus size={16} /> Add holiday</button></> : undefined} />
      <Card flush>
        <FilterBar>
          <select className="select" aria-label="Year" value={year} onChange={(e) => setYear(e.target.value)} style={{ width: 110 }}>{YEARS.map((y) => <option key={y}>{y}</option>)}</select>
          <SearchBox onSearch={setSearch} placeholder="Search holidays" />
          <FilterSelect value={type} onChange={setType} placeholder="All types" options={HOLIDAY_TYPES} />
        </FilterBar>
        <Async loading={list.loading} error={list.error} hasData={!!list.data} onRetry={list.retry}>
          <DataTable rows={rows} rowKey={(h) => h.id}
            emptyTitle={`No holidays in ${year}`} emptyHint="Add them one by one or import a spreadsheet."
            emptyAction={canEdit ? { label: 'Add holiday', onClick: () => open('new') } : undefined}
            columns={[
              { header: 'Date', render: (h) => <><b>{fmtDate(h.date)}</b><div className="small muted">{format(parseISO(h.date), 'EEEE')}</div></> },
              { header: 'Holiday', render: (h) => <>{h.name}{h.description && <div className="small muted clip">{h.description}</div>}</> },
              { header: 'Type', render: (h) => HOLIDAY_TYPES.find((t) => t.value === h.holiday_type)?.label ?? h.holiday_type, hideOnMobile: true },
              { header: 'Pay', render: (h) => <ToneBadge tone={h.pay_type === 'PAID' ? 'good' : 'neutral'}>{h.pay_type === 'PAID' ? 'Paid' : 'Unpaid'}</ToneBadge> },
              { header: 'Attendance', render: (h) => (h.is_optional ? <ToneBadge tone="info">Optional</ToneBadge> : <span className="muted">Off for all</span>), hideOnMobile: true },
              { header: 'Branches', render: (h) => (h.branches?.length ? <div className="row" style={{ gap: 4 }}>{h.branches.map((b) => <ToneBadge key={b.id} tone="neutral">{b.name}</ToneBadge>)}</div> : <span className="muted">All branches</span>), hideOnMobile: true },
            ]}
            actions={canEdit ? [
              { label: 'Edit', icon: <Pencil size={16} />, inline: true, onClick: open },
              { label: 'Remove', icon: <Power size={16} />, danger: true, onClick: deactivate },
            ] : []} />
        </Async>
      </Card>

      <Modal guard open={edit !== null} title={edit === 'new' ? 'Add holiday' : 'Edit holiday'} onClose={() => setEdit(null)} width={520}
        footer={<><button className="btn" onClick={() => setEdit(null)}>Cancel</button><button className="btn btn-primary" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save'}</button></>}>
        <div className="stack">
          <div className="two-col">
            <DateField label="Date" value={f.date} onChange={set('date')} required error={errs.date} />
            <TextField label="Name" value={f.name} onChange={set('name')} required error={errs.name} maxLength={150} />
          </div>
          <div className="two-col">
            <SelectField label="Type" value={f.type} onChange={set('type')} allowEmpty={false} options={HOLIDAY_TYPES} error={errs.holiday_type} />
            <SelectField label="Pay" value={f.pay} onChange={set('pay')} allowEmpty={false} options={[{ value: 'PAID', label: 'Paid' }, { value: 'UNPAID', label: 'Unpaid' }]} error={errs.pay_type} />
          </div>
          <Toggle label="Optional holiday" hint="A working day for everyone until an employee's request for it is approved; then it is a holiday for that employee only. Off = day off for everyone." checked={f.optional} onChange={set('optional')} />
          {(branches.data?.length ?? 0) > 1 && <div className="field">
            <label>Branches</label>
            <div className="row" style={{ gap: '6px 14px' }}>
              {(branches.data ?? []).map((b) => <label key={b.id} className="row small" style={{ gap: 6 }}>
                <input type="checkbox" checked={branchIds.includes(b.id)} onChange={(e) => setBranchIds((ids) => e.target.checked ? [...ids, b.id] : ids.filter((x) => x !== b.id))} /> {b.name}</label>)}
            </div>
            <span className="hint">None ticked = every branch. Two holidays can share a date when their branches do not overlap.</span>
            {errs.branch_ids && <span className="err" role="alert">{errs.branch_ids}</span>}
          </div>}
          <TextField label="Description" value={f.description} onChange={set('description')} multiline rows={2} maxLength={250} error={errs.description} />
        </div>
      </Modal>

      <Modal open={imp} title="Import holidays from Excel" onClose={() => setImp(false)} width={check ? 860 : 620}
        footer={<><button className="btn" onClick={() => setImp(false)}>Cancel</button><button className="btn btn-primary" disabled={busy || !file || reading || (!!check && (check.bad > 0 || check.missing.length > 0 || check.ok === 0))} onClick={runImport}>{busy ? 'Importing…' : check ? `Import ${check.ok} holiday${check.ok === 1 ? '' : 's'}` : 'Import'}</button></>}>
        <div className="stack">
          <Banner>An .xlsx file (max 5 MB, 1000 rows) with a header row. Required columns: <b>date, name, holiday_type, pay_type</b>. Optional: is_optional, description. All or nothing: if any row is wrong, nothing is imported.</Banner>
          <div><button className="btn btn-sm" onClick={template}><Download size={14} /> Download template</button></div>
          <div className="muted small">holiday_type: PUBLIC, NATIONAL, FESTIVAL, COMPANY, OTHER · pay_type: PAID or UNPAID · is_optional: YES/NO, TRUE/FALSE, 1/0 · date: YYYY-MM-DD.</div>
          <FileUpload accept=".xlsx" onFiles={(fs) => void pick(fs[0] ?? null)} label={file ? file.name : 'Click to choose the .xlsx file or drop it here'} />
          {reading && <div className="muted small">Reading the file…</div>}
          {check && <HolidayPreview c={check} serverErrors={rowErrs} />}
          {impMsg && <Banner kind="error">{impMsg}</Banner>}
          {rowErrs.length > 0 && !check && (
            <ul className="import-errors">
              {rowErrs.slice(0, 50).map((e) => <li key={e.row}><b>Row {e.row}:</b> {Object.entries(e.errors ?? {}).map(([k, v]) => `${k} – ${v}`).join('; ')}</li>)}
              {rowErrs.length > 50 && <li>…and {rowErrs.length - 50} more rows.</li>}
            </ul>
          )}
        </div>
      </Modal>
    </div>
  );
}

/* ---------- batch 66: check the holiday file in the browser before importing ---------- */
const H_REQUIRED = ['date', 'name', 'holiday_type', 'pay_type'];
const H_ALLOWED = [...H_REQUIRED, 'is_optional', 'description'];
const H_TYPES = HOLIDAY_TYPES.map((t) => t.value as string);
const YES = ['true', 'yes', '1', ''], NO = ['false', 'no', '0'];
interface HolidayRow { row: number; date: string; name: string; type: string; pay: string; optional: boolean; description: string; problems: string[] }
interface HolidayCheck { rows: HolidayRow[]; missing: string[]; ignored: string[]; ok: number; bad: number }

/** Normalise a date cell: YYYY-MM-DD, DD-MM-YYYY or DD/MM/YYYY -> YYYY-MM-DD (the server wants YYYY-MM-DD). */
function hDate(v: string): { iso: string; asIs: boolean } {
  const t = v.trim();
  let m = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (m) return { iso: `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`, asIs: true };
  m = t.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
  if (m) return { iso: `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`, asIs: false };
  return { iso: '', asIs: false };
}
const validIso = (iso: string) => { const d = new Date(`${iso}T00:00:00Z`); return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === iso; };

async function checkHolidayFile(file: File): Promise<HolidayCheck> {
  if (!file.name.toLowerCase().endsWith('.xlsx')) throw new Error('Only .xlsx Excel files are supported.');
  if (file.size > 5 * 1024 * 1024) throw new Error('File size cannot exceed 5 MB.');
  const sheet = await readXlsx(file, ['date']);
  const keys = sheet.header.map((h) => h.toLowerCase().trim().replace(/\s+/g, '_'));
  const missing = H_REQUIRED.filter((k) => !keys.includes(k));
  const ignored = sheet.header.filter((h, i) => h && !H_ALLOWED.includes(keys[i]));
  const at = (cells: string[], k: string) => { const i = keys.indexOf(k); return i >= 0 ? (cells[i] ?? '').trim() : ''; };
  const seen = new Map<string, number>();
  const rows: HolidayRow[] = sheet.rows.slice(0, 1001).map(({ row, cells }) => {
    const problems: string[] = [];
    const d = hDate(at(cells, 'date'));
    if (!at(cells, 'date')) problems.push('Date is empty.');
    else if (!d.iso || !validIso(d.iso)) problems.push('Date is not valid (use YYYY-MM-DD).');
    else if (!d.asIs) problems.push(`Write the date as ${d.iso} (YYYY-MM-DD).`);
    else if (seen.has(d.iso)) problems.push(`Same date as row ${seen.get(d.iso)}.`);
    if (d.iso) seen.set(d.iso, seen.get(d.iso) ?? row);
    const name = at(cells, 'name');
    if (!name) problems.push('Name is empty.'); else if (name.length > 150) problems.push('Name is longer than 150 characters.');
    const type = at(cells, 'holiday_type').toUpperCase();
    if (!H_TYPES.includes(type)) problems.push(type ? `Holiday type “${type}” is not one of ${H_TYPES.join(', ')}.` : 'Holiday type is empty.');
    const pay = at(cells, 'pay_type').toUpperCase();
    if (pay !== 'PAID' && pay !== 'UNPAID') problems.push(pay ? `Pay type “${pay}” must be PAID or UNPAID.` : 'Pay type is empty.');
    const opt = at(cells, 'is_optional').toLowerCase();
    if (!YES.includes(opt) && !NO.includes(opt)) problems.push('is_optional must be YES or NO.');
    return { row, date: d.iso || at(cells, 'date'), name, type, pay, optional: opt !== '' && YES.includes(opt), description: at(cells, 'description'), problems };
  });
  if (sheet.rows.length > 1000) rows[1000].problems.push('More than 1000 rows: split the file.');
  // already in the calendar
  const dates = rows.map((r) => r.date).filter((x) => /^\d{4}-\d{2}-\d{2}$/.test(x)).sort();
  if (dates.length) {
    const r = await svc.holidayList({ date_from: dates[0], date_to: dates[dates.length - 1] });
    const have = new Map((r.ok && r.data ? r.data : []).filter((h) => h.is_active !== false).map((h) => [h.date, h.name]));
    rows.forEach((x) => { if (have.has(x.date)) x.problems.push(`Already a holiday on this date: ${have.get(x.date)}.`); });
  }
  const bad = rows.filter((r) => r.problems.length).length;
  return { rows, missing, ignored, ok: rows.length - bad, bad };
}

function HolidayPreview({ c, serverErrors }: { c: HolidayCheck; serverErrors: ImportRowError[] }) {
  const server = new Map(serverErrors.map((e) => [e.row, Object.entries(e.errors ?? {}).map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(' ') : String(v)}`).join('; ')]));
  const [onlyBad, setOnlyBad] = useState(false);
  const shown = c.rows.filter((r) => !onlyBad || r.problems.length || server.has(r.row));
  return (
    <div className="stack-sm">
      <div className="imp-tiles">
        <div><span>Rows in file</span><b>{c.rows.length}</b></div>
        <div className="good"><span>Ready</span><b>{c.ok}</b></div>
        <div className={c.bad ? 'bad' : ''}><span>With problems</span><b>{c.bad}</b></div>
      </div>
      {c.missing.length > 0 && <Banner kind="error">Missing columns: <b>{c.missing.join(', ')}</b>. Use the template’s header row.</Banner>}
      {c.ignored.length > 0 && <Banner kind="warn">These columns are not used and are ignored: {c.ignored.join(', ')}.</Banner>}
      {c.bad > 0 && <Banner kind="error">Fix the {c.bad} row{c.bad === 1 ? '' : 's'} marked below and choose the file again. Holidays are imported all together, so one wrong row stops the whole file.</Banner>}
      {c.rows.length > 0 && <label className="small" style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}><input type="checkbox" checked={onlyBad} onChange={(e) => setOnlyBad(e.target.checked)} /> Show only rows with problems</label>}
      <div className="table-wrap imp-table"><table className="table">
        <thead><tr><th>Row</th><th>Date</th><th>Name</th><th>Type</th><th>Pay</th><th>Optional</th><th>Check</th></tr></thead>
        <tbody>{shown.slice(0, 300).map((r) => {
          const probs = [...r.problems, ...(server.has(r.row) ? [server.get(r.row)!] : [])];
          return (
            <tr key={r.row} className={probs.length ? 'imp-bad' : ''}>
              <td>{r.row}</td><td>{/^\d{4}-\d{2}-\d{2}$/.test(r.date) ? fmtDate(r.date) : r.date || '—'}</td><td>{r.name || '—'}</td>
              <td>{r.type || '—'}</td><td>{r.pay || '—'}</td><td>{r.optional ? 'Yes' : 'No'}</td>
              <td>{probs.length ? <span className="text-danger small">{probs.join(' ')}</span> : <ToneBadge tone="good">Ready</ToneBadge>}</td>
            </tr>
          );
        })}</tbody>
      </table></div>
      {shown.length > 300 && <div className="small muted">Showing the first 300 rows.</div>}
    </div>
  );
}
