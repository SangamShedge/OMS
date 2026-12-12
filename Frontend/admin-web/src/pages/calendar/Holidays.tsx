import { useMemo, useState } from 'react';
import { branchList } from '../../services/accounts';
import { format, parseISO } from 'date-fns';
import { Download, FileUp, Pencil, Plus, Power } from 'lucide-react';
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
          <button className="btn" onClick={() => { setImp(true); setFile(null); setRowErrs([]); setImpMsg(''); }}><FileUp size={16} /> Import Excel</button>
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

      <Modal open={edit !== null} title={edit === 'new' ? 'Add holiday' : 'Edit holiday'} onClose={() => setEdit(null)} width={520}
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

      <Modal open={imp} title="Import holidays from Excel" onClose={() => setImp(false)} width={620}
        footer={<><button className="btn" onClick={() => setImp(false)}>Cancel</button><button className="btn btn-primary" disabled={busy || !file} onClick={runImport}>{busy ? 'Importing…' : 'Import'}</button></>}>
        <div className="stack">
          <Banner>An .xlsx file (max 5 MB, 1000 rows) with a header row. Required columns: <b>date, name, holiday_type, pay_type</b>. Optional: is_optional, description. All or nothing: if any row is wrong, nothing is imported.</Banner>
          <div><button className="btn btn-sm" onClick={template}><Download size={14} /> Download template</button></div>
          <div className="muted small">holiday_type: PUBLIC, NATIONAL, FESTIVAL, COMPANY, OTHER · pay_type: PAID or UNPAID · is_optional: YES/NO, TRUE/FALSE, 1/0 · date: YYYY-MM-DD.</div>
          <FileUpload accept=".xlsx" onFiles={(fs) => { setFile(fs[0] ?? null); setRowErrs([]); setImpMsg(''); }} label={file ? file.name : 'Click to choose the .xlsx file or drop it here'} />
          {impMsg && <Banner kind="error">{impMsg}</Banner>}
          {rowErrs.length > 0 && (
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
