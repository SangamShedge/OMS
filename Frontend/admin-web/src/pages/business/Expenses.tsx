import { ImportDialog } from '../imports/ImportDialog';
import { usePayOptions } from '../../components/usePayOptions';
import { QuickRange } from '../../components/DateRangeBar';
import { DirectPayDialog } from '../../components/DirectPayDialog';
import { useState } from 'react';
import { BadgeCheck, Download, Pencil, Plus, Power } from 'lucide-react';
import { PageHeader, Card, Banner } from '../../components/Page';
import { Async } from '../../components/EmptyState';
import { DataTable } from '../../components/DataTable';
import { FilterBar, FilterSelect, SearchBox } from '../../components/FilterBar';
import { StatusBadge } from '../../components/Badge';
import { Modal } from '../../components/Modal';
import { TextField, SelectField, DateField } from '../../components/Field';
import { DocsEdit } from '../../components/DocsEdit';
import { useToast } from '../../components/Toast';
import { useConfirm } from '../../components/ConfirmDialog';
import { useAuth } from '../../core/auth';
import { useApi } from '../../core/useApi';
import { fieldErrors } from '../../core/helpers';
import { fmtDate, fmtInr, num } from '../../core/format';
import type { FieldErrors } from '../../models/common';
import { EXPENSE_TYPES } from '../../models/business';
import type { Expense } from '../../models/business';
import * as svc from '../../services/business';
import { opts, money, overdue } from './labels';
import { useProjectOptions, useVendorOptions } from './useLookups';
import { PayFields, payBlank, payBody, payCheck } from './PayFields';
import type { PayState } from './PayFields';

const blank = { title: '', description: '', expense_type: 'office', amount: '', expense_date: '', due_date: '', vendor: '', project: '', notes: '' };

/** Company expenses (bills the company pays). Reimbursements to employees are on their own page. */
export default function Expenses() {
  const [importing, setImporting] = useState(false); // batch 66: Excel import
  const toast = useToast(); const confirm = useConfirm(); const { can } = useAuth();
  const payDirect = usePayOptions().direct('EXPENSE');
  const manage = can('expense.manage');
  const [direct, setDirect] = useState<Expense | null>(null);
  const vendors = useVendorOptions(); const projects = useProjectOptions();
  const [search, setSearch] = useState(''); const [type, setType] = useState(''); const [pay, setPay] = useState(''); const [vendor, setVendor] = useState(''); const [proj, setProj] = useState('');
  const [from, setFrom] = useState(''); const [to, setTo] = useState('');
  const list = useApi(() => svc.expenseList({ search, expense_type: type, payment_status: pay, vendor_id: vendor ? Number(vendor) : undefined, project_id: proj ? Number(proj) : undefined, expense_date_from: from, expense_date_to: to }), [search, type, pay, vendor, proj, from, to]);
  const rows = list.data ?? [];
  const total = rows.reduce((s, e) => s + num(e.amount), 0), unpaid = rows.filter((e) => e.payment_status === 'unpaid').reduce((s, e) => s + num(e.amount), 0);

  const [edit, setEdit] = useState<Expense | 'new' | null>(null);
  const [f, setF] = useState(blank); const [pf, setPf] = useState<PayState>(payBlank); const [errs, setErrs] = useState<FieldErrors>({}); const [busy, setBusy] = useState(false);
  const [files, setFiles] = useState<File[]>([]); const [removed, setRemoved] = useState<number[]>([]);
  const [manualFailure, setManualFailure] = useState('');
  const [quick, setQuick] = useState<Expense | null>(null); const [qp, setQp] = useState<PayState>(payBlank);
  const set = (k: keyof typeof blank) => (v: string) => setF((p) => ({ ...p, [k]: v }));

  function open(x: Expense | 'new') {
    setErrs({}); setFiles([]); setRemoved([]); setEdit(x);
    if (x === 'new') { setF(blank); setPf(payBlank); return; }
    setF({ title: x.title, description: x.description ?? '', expense_type: x.expense_type, amount: String(num(x.amount)), expense_date: x.expense_date, due_date: x.due_date ?? '', vendor: String(x.vendor ?? ''), project: String(x.project ?? ''), notes: x.notes ?? '' });
    setPf({ payment_status: x.payment_status, payment_date: x.payment_date ?? '', payment_method: x.payment_method ?? '', reference_number: x.reference_number ?? '' });
  }
  async function save() {
    const e: FieldErrors = { ...payCheck(pf) };
    if (!f.title.trim()) e.title = 'Give the expense a title.';
    if (!f.amount || Number(f.amount) <= 0) e.amount = 'Enter an amount above 0.';
    if (!f.expense_date) e.expense_date = 'Choose the expense date.';
    setErrs(e); if (Object.keys(e).length) return;
    const body: Record<string, unknown> = { title: f.title.trim(), description: f.description.trim(), expense_type: f.expense_type, amount: money(f.amount), expense_date: f.expense_date, due_date: f.due_date || null, vendor: f.vendor ? Number(f.vendor) : null, project: f.project ? Number(f.project) : null, notes: f.notes.trim(), ...payBody(pf) };
    if (pf.payment_status === 'unpaid') { body.payment_date = null; body.payment_method = null; }
    setBusy(true);
    const r = edit === 'new' ? await svc.expenseCreate(body, files) : await svc.expenseUpdate((edit as Expense).id, { ...body, ...(removed.length ? { remove_document_ids: removed } : {}) }, files);
    setBusy(false);
    if (!r.ok) { setErrs(fieldErrors(r)); toast.result(r); return; }
    toast.result(r); setEdit(null); list.reload();
  }
  async function markPaid() {
    if (!quick) return;
    const e = payCheck(qp); if (Object.keys(e).length) { setErrs(e); return; }
    setManualFailure(''); setBusy(true); const r = await svc.expenseUpdate(quick.id, { payment_status: 'paid', payment_date: qp.payment_date, payment_method: qp.payment_method, ...(qp.reference_number ? { reference_number: qp.reference_number } : {}) }); setBusy(false);
    if (!r.ok) { setErrs(fieldErrors(r)); setManualFailure(r.message); return; }
    toast.result(r); setQuick(null); list.reload();
  }
  async function remove(x: Expense) {
    if (!(await confirm({ title: 'Remove expense', message: `Remove “${x.title}” (${fmtInr(x.amount)})?`, confirmText: 'Remove', danger: true }))) return;
    const r = await svc.expenseDeactivate(x.id); toast.result(r); if (r.ok) list.reload();
  }

  return (
    <div className="page">
      <PageHeader title="Expenses" subtitle={rows.length ? `${rows.length} shown · total ${fmtInr(total)} · not paid ${fmtInr(unpaid)}` : 'Bills and costs the company pays.'}
        actions={manage ? <div className="row-actions"><button className="btn" onClick={() => setImporting(true)}><Download size={16} /> Import from Excel</button><button className="btn btn-primary" onClick={() => open('new')}><Plus size={16} /> Add expense</button></div> : undefined} />
      {importing && <ImportDialog kind="EXPENSES" onClose={() => setImporting(false)} onFinished={() => list.reload()} />}
      <Card flush>
        <FilterBar>
          <SearchBox onSearch={setSearch} placeholder="Search title or number" />
          <FilterSelect value={type} onChange={setType} placeholder="Any type" options={opts(EXPENSE_TYPES)} />
          <FilterSelect value={pay} onChange={setPay} placeholder="Paid and unpaid" options={[{ value: 'paid', label: 'Paid' }, { value: 'unpaid', label: 'Not paid' }]} />
          <FilterSelect value={vendor} onChange={setVendor} placeholder="Any vendor" options={vendors} />
          <FilterSelect value={proj} onChange={setProj} placeholder="Any project" options={projects} />
          <input className="input" type="date" aria-label="From date" value={from} onChange={(e) => setFrom(e.target.value)} style={{ width: 150 }} />
          <input className="input" type="date" aria-label="To date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} style={{ width: 150 }} />
          <QuickRange from={from} to={to} onChange={(a, b) => { setFrom(a); setTo(b); }} />
        </FilterBar>
        <Async loading={list.loading} error={list.error} hasData={!!list.data} onRetry={list.retry}>
          <DataTable rows={rows} rowKey={(x) => x.id} onRowClick={manage ? open : undefined}
            emptyTitle="No expenses found" emptyHint={manage ? 'Add an expense, or clear the filters.' : undefined} emptyAction={manage ? { label: 'Add expense', onClick: () => open('new') } : undefined}
            columns={[
              { header: 'Expense', render: (x) => <div><b>{x.title}</b><div className="small muted">{x.expense_number} · {x.expense_type_display}</div></div> },
              { header: 'Date', render: (x) => fmtDate(x.expense_date), hideOnMobile: true },
              { header: 'Vendor / project', render: (x) => <div>{x.vendor_name ?? '—'}<div className="small muted">{x.project_name}</div></div>, hideOnMobile: true },
              { header: 'Amount', render: (x) => fmtInr(x.amount) },
              { header: 'Payment', render: (x) => <div><StatusBadge status={x.payment_status === 'paid' ? 'PAID' : 'UNPAID'} />{x.payment_status === 'unpaid' && overdue(x.due_date, false) && <div className="small text-bad">Overdue</div>}</div> },
            ]}
            actions={manage ? [
              { label: 'Direct Pay', icon: <BadgeCheck size={16} />, hidden: (x) => !payDirect || !x.vendor || !x.is_active || x.payment_status !== 'unpaid', onClick: setDirect },
              { label: 'Manual Pay', icon: <BadgeCheck size={16} />, inline: true, hidden: (x) => x.payment_status === 'paid', onClick: (x) => { setManualFailure(''); setQuick(x); setQp({ ...payBlank, payment_status: 'paid', payment_date: new Date().toISOString().slice(0, 10), payment_method: 'bank_transfer' }); setErrs({}); } },
              { label: 'Edit', icon: <Pencil size={16} />, onClick: open },
              { label: 'Remove', icon: <Power size={16} />, danger: true, onClick: remove },
            ] : []} />
        </Async>
      </Card>

      <Modal guard open={edit !== null} title={edit === 'new' ? 'Add expense' : 'Edit expense'} onClose={() => setEdit(null)} width={760}
        footer={<><button className="btn" onClick={() => setEdit(null)}>Cancel</button><button className="btn btn-primary" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save'}</button></>}>
        <div className="stack">
          <div className="form-2">
            <TextField label="Title" required value={f.title} onChange={set('title')} error={errs.title} maxLength={200} />
            <SelectField label="Type" allowEmpty={false} value={f.expense_type} onChange={set('expense_type')} options={opts(EXPENSE_TYPES)} error={errs.expense_type} />
            <TextField label="Amount (₹)" required kind="decimal" maxLength={12} value={f.amount} onChange={set('amount')} error={errs.amount} />
            <DateField label="Expense date" required value={f.expense_date} onChange={set('expense_date')} error={errs.expense_date} />
            <DateField label="Payment due date" value={f.due_date} onChange={set('due_date')} error={errs.due_date} />
            <SelectField label="Vendor" value={f.vendor} onChange={set('vendor')} options={vendors} placeholder="No vendor" error={errs.vendor} />
            <SelectField label="Project" value={f.project} onChange={set('project')} options={projects} placeholder="Not for a project" error={errs.project} />
          </div>
          <PayFields v={pf} set={(p) => setPf((x) => ({ ...x, ...p }))} errs={errs} />
          <TextField label="Description" multiline rows={2} value={f.description} onChange={set('description')} error={errs.description} />
          <TextField label="Notes" multiline rows={2} value={f.notes} onChange={set('notes')} error={errs.notes} />
          <DocsEdit label="Bills and receipts" existing={edit && edit !== 'new' ? edit.documents : []} removed={removed} onRemoved={setRemoved} files={files} onFiles={setFiles} />
        </div>
      </Modal>

      {direct && <DirectPayDialog source="EXPENSE" targets={[{ id: direct.id, name: direct.vendor_name ?? direct.title, amount: direct.amount, vendorId: direct.vendor ?? undefined }]}
        onClose={() => setDirect(null)} onPaid={list.reload} />}
      <Modal open={!!quick} title={quick ? `Manual Pay · ${quick.title}` : ''} onClose={() => setQuick(null)} width={560}
        footer={<><button className="btn" onClick={() => setQuick(null)}>Cancel</button><button className="btn btn-primary" disabled={busy} onClick={markPaid}>{busy ? 'Saving…' : 'Record manual payment'}</button></>}>
        {manualFailure && <Banner kind="error">{manualFailure}</Banner>}
        <PayFields v={qp} set={(p) => setQp((x) => ({ ...x, ...p, payment_status: 'paid' }))} errs={errs} />
      </Modal>
    </div>
  );
}
