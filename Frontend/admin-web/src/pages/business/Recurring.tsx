import { usePayOptions } from '../../components/usePayOptions';
import { DirectPayDialog } from '../../components/DirectPayDialog';
import { useState } from 'react';
import { CalendarPlus, Pencil, Plus, Power, Trash2 } from 'lucide-react';
import { PageHeader, Card, Banner } from '../../components/Page';
import { Async } from '../../components/EmptyState';
import { DataTable } from '../../components/DataTable';
import { FilterBar, FilterSelect, SearchBox } from '../../components/FilterBar';
import { ActiveBadge, StatusBadge } from '../../components/Badge';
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
import type { Recurring, Entry } from '../../models/business';
import { RECURRING_TYPES, PAY_METHODS } from '../../models/business';
import * as svc from '../../services/business';
import { opts, pretty, money, today } from './labels';
import { useProjectOptions, useVendorOptions } from './useLookups';
import { PayFields, payBlank, payBody, payCheck } from './PayFields';
import type { PayState } from './PayFields';
import './business.css';

const FREQ = ['monthly', 'bimonthly', 'quarterly', 'half_yearly', 'yearly'];
const FREQ_LABEL: Record<string, string> = { monthly: 'Monthly', bimonthly: 'Every 2 months', quarterly: 'Quarterly', half_yearly: 'Every 6 months', yearly: 'Yearly', one_time: 'One time' };
const freqOpts = FREQ.map((v) => ({ value: v, label: FREQ_LABEL[v] }));
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const blank = { title: '', description: '', expense_type: 'electricity', vendor: '', project: '', frequency: 'monthly', start_date: '', end_date: '', notes: '',
  amount_mode: 'fixed', default_amount: '', due_day: '', remind_days_before: '3', auto_create: 'yes', auto_debit: 'no', auto_debit_method: 'bank_transfer' };
const eBlank = { year: String(new Date().getFullYear()), month: String(new Date().getMonth() + 1), amount: '', due_date: '', notes: '' };

/**
 * Bills that come again and again (rent, electricity, internet).
 * 1) Create the recurring expense once. 2) Each period, open “Bills” and add that month's amount and whether it is paid.
 */
export default function RecurringPage() {
  const toast = useToast(); const confirm = useConfirm(); const { can } = useAuth();
  const payDirect = usePayOptions().direct('RECURRING_EXPENSE');
  const manage = can('expense.manage');
  const [direct, setDirect] = useState<{ entry: Entry; parent: Recurring } | null>(null);
  const vendors = useVendorOptions(); const projects = useProjectOptions();
  const [search, setSearch] = useState(''); const [type, setType] = useState(''); const [freq, setFreq] = useState('');
  const list = useApi(() => svc.recurringList({ search, expense_type: type, frequency: freq }), [search, type, freq]);

  const [edit, setEdit] = useState<Recurring | 'new' | null>(null);
  const [f, setF] = useState(blank); const [errs, setErrs] = useState<FieldErrors>({}); const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof blank) => (v: string) => setF((p) => ({ ...p, [k]: v }));

  // bills (entries) of one recurring expense
  const [bills, setBills] = useState<number | null>(null);
  const det = useApi(() => (bills ? svc.recurringDetail(bills) : Promise.resolve({ ok: true, status: 200, message: '', data: null, errors: {}, raw: {} })), [bills]);
  const [entryFailure, setEntryFailure] = useState('');
  const [manualEntry, setManualEntry] = useState(false);
  const [en, setEn] = useState<Entry | 'new' | null>(null); const [ef, setEf] = useState(eBlank); const [ep, setEp] = useState<PayState>(payBlank); const [eerrs, setEerrs] = useState<FieldErrors>({});
  const [files, setFiles] = useState<File[]>([]); const [removed, setRemoved] = useState<number[]>([]);
  const setE = (k: keyof typeof eBlank) => (v: string) => setEf((p) => ({ ...p, [k]: v }));

  function open(r: Recurring | 'new') {
    setErrs({}); setEdit(r);
    setF(r === 'new' ? blank : { title: r.title, description: r.description ?? '', expense_type: r.expense_type, vendor: String(r.vendor ?? ''), project: String(r.project ?? ''), frequency: r.frequency, start_date: r.start_date, end_date: r.end_date ?? '', notes: r.notes ?? '',
      amount_mode: r.amount_varies ? 'varies' : 'fixed', default_amount: r.default_amount != null ? String(num(r.default_amount)) : '', due_day: r.due_day ? String(r.due_day) : '',
      remind_days_before: String(r.remind_days_before ?? 3), auto_create: r.auto_create_entries === false ? 'no' : 'yes', auto_debit: r.auto_debit ? 'yes' : 'no', auto_debit_method: r.auto_debit_method || 'bank_transfer' });
  }
  async function save() {
    const e: FieldErrors = {};
    if (!f.title.trim()) e.title = 'Give it a title, e.g. Office rent.';
    if (!f.start_date) e.start_date = 'Choose when it starts.';
    if (f.start_date && f.end_date && f.end_date < f.start_date) e.end_date = 'End date cannot be before the start date.';
    const fixed = f.amount_mode === 'fixed';
    if (fixed && f.default_amount && !(Number(f.default_amount) > 0)) e.default_amount = 'Enter an amount above 0.';
    if (fixed && f.auto_debit === 'yes' && !f.default_amount) e.default_amount = 'Auto-debit needs a fixed amount.';
    if (f.due_day && (Number(f.due_day) < 1 || Number(f.due_day) > 31)) e.due_day = 'Enter a day from 1 to 31.';
    if (f.remind_days_before && Number(f.remind_days_before) > 60) e.remind_days_before = 'At most 60 days.';
    setErrs(e); if (Object.keys(e).length) return;
    const autoDebit = fixed && f.auto_debit === 'yes';
    const body = { title: f.title.trim(), description: f.description.trim(), expense_type: f.expense_type, vendor: f.vendor ? Number(f.vendor) : null, project: f.project ? Number(f.project) : null, frequency: f.frequency, start_date: f.start_date, end_date: f.end_date || null, notes: f.notes.trim(),
      amount_varies: !fixed, default_amount: fixed && f.default_amount ? money(f.default_amount) : null, due_day: f.due_day ? Number(f.due_day) : null,
      remind_days_before: Number(f.remind_days_before || 3), auto_create_entries: f.auto_create === 'yes', auto_debit: autoDebit, ...(autoDebit ? { auto_debit_method: f.auto_debit_method } : {}) };
    setBusy(true); const r = edit === 'new' ? await svc.recurringCreate(body) : await svc.recurringUpdate((edit as Recurring).id, body); setBusy(false);
    if (!r.ok) { setErrs(fieldErrors(r)); toast.result(r); return; }
    toast.result(r); setEdit(null); list.reload();
  }
  async function stop(r: Recurring) {
    if (!(await confirm({ title: 'Stop recurring expense', message: `Stop “${r.title}”? Its saved bills are kept.`, confirmText: 'Stop', danger: true }))) return;
    const x = await svc.recurringDeactivate(r.id); toast.result(x); if (x.ok) list.reload();
  }
  function openEntry(x: Entry | 'new') {
    setEerrs({}); setEntryFailure(''); setManualEntry(false); setFiles([]); setRemoved([]); setEn(x);
    if (x === 'new') { setEf(eBlank); setEp(payBlank); return; }
    setEf({ year: String(x.year), month: String(x.month), amount: x.amount == null ? '' : String(num(x.amount)), due_date: x.due_date ?? '', notes: x.notes ?? '' });
    setEp({ payment_status: x.payment_status, payment_date: x.payment_date ?? '', payment_method: x.payment_method ?? '', reference_number: x.reference_number ?? '' });
  }
  async function saveEntry() {
    if (!bills) return;
    const e: FieldErrors = { ...payCheck(ep) };
    if (!ef.amount || Number(ef.amount) <= 0) e.amount = 'Enter the bill amount.';
    if (!ef.year || Number(ef.year) < 2000) e.year = 'Enter a 4-digit year.';
    setEerrs(e); if (Object.keys(e).length) return;
    const body: Record<string, unknown> = { year: Number(ef.year), month: Number(ef.month), amount: money(ef.amount), due_date: ef.due_date || null, notes: ef.notes.trim(), ...payBody(ep) };
    if (ep.payment_status === 'unpaid') { body.payment_date = null; body.payment_method = null; }
    setBusy(true);
    setEntryFailure('');
    const r = en === 'new' ? await svc.entryCreate({ recurring_expense: bills, ...body }, files) : await svc.entryUpdate((en as Entry).id, { ...body, ...(removed.length ? { remove_document_ids: removed } : {}) }, files);
    setBusy(false);
    if (!r.ok) { setEerrs(fieldErrors(r)); setEntryFailure(r.message); return; }
    toast.result(r); setEn(null); det.reload();
  }
  async function delEntry(x: Entry) {
    if (!(await confirm({ title: 'Delete bill', message: `Delete the ${MONTHS[x.month - 1]} ${x.year} bill${x.amount != null ? ` of ${fmtInr(x.amount)}` : ''}? This cannot be undone.`, confirmText: 'Delete', danger: true }))) return;
    const r = await svc.entryDelete(x.id); toast.result(r); if (r.ok) det.reload();
  }
  const d = det.data;

  return (
    <div className="page">
      <PageHeader title="Recurring expenses" subtitle="Rent, electricity, internet and other bills that repeat. Open “Bills” to record each period."
        actions={manage ? <button className="btn btn-primary" onClick={() => open('new')}><Plus size={16} /> Add recurring expense</button> : undefined} />
      <Card flush>
        <FilterBar>
          <SearchBox onSearch={setSearch} placeholder="Search title" />
          <FilterSelect value={type} onChange={setType} placeholder="Any type" options={opts(RECURRING_TYPES)} />
          <FilterSelect value={freq} onChange={setFreq} placeholder="Any frequency" options={freqOpts} />
        </FilterBar>
        <Async loading={list.loading} error={list.error} hasData={!!list.data} onRetry={list.retry}>
          <DataTable rows={list.data ?? []} rowKey={(r) => r.id} onRowClick={(r) => setBills(r.id)}
            emptyTitle="No recurring expenses yet" emptyAction={manage ? { label: 'Add recurring expense', onClick: () => open('new') } : undefined}
            columns={[
              { header: 'Expense', render: (r) => <div><b>{r.title}</b><div className="small muted">{r.expense_type_display} · {FREQ_LABEL[r.frequency] ?? r.frequency_display}</div></div> },
              { header: 'Vendor / project', render: (r) => <div>{r.vendor_name ?? '—'}<div className="small muted">{r.project_name}</div></div>, hideOnMobile: true },
              { header: 'Amount', render: (r) => r.amount_varies ? <span className="muted">Changes</span> : r.default_amount ? fmtInr(r.default_amount) : <span className="muted">—</span>, hideOnMobile: true },
              { header: 'Next due', render: (r) => r.next_due ? <div>{fmtDate(r.next_due.due_date)}{r.auto_debit && <div className="small muted">Auto-debit</div>}</div> : <span className="muted">—</span>, hideOnMobile: true },
              { header: 'Period', render: (r) => `${fmtDate(r.start_date)} – ${r.end_date ? fmtDate(r.end_date) : 'open'}`, hideOnMobile: true },
              { header: 'Status', render: (r) => <ActiveBadge active={r.is_active} /> },
            ]}
            actions={[
              { label: 'Bills', icon: <CalendarPlus size={16} />, inline: true, onClick: (r) => setBills(r.id) },
              { label: 'Edit', icon: <Pencil size={16} />, hidden: () => !manage, onClick: open },
              { label: 'Stop recurring', icon: <Power size={16} />, danger: true, hidden: (r) => !manage || !r.is_active, onClick: stop },
            ]} />
        </Async>
      </Card>

      <Modal guard open={edit !== null} title={edit === 'new' ? 'Add recurring expense' : 'Edit recurring expense'} onClose={() => setEdit(null)} width={680}
        footer={<><button className="btn" onClick={() => setEdit(null)}>Cancel</button><button className="btn btn-primary" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save'}</button></>}>
        <div className="stack-sm">
          <div className="form-2">
            <TextField label="Title" required value={f.title} onChange={set('title')} error={errs.title} maxLength={200} />
            <SelectField label="Type" allowEmpty={false} value={f.expense_type} onChange={set('expense_type')} options={opts(RECURRING_TYPES)} error={errs.expense_type} />
            <SelectField label="How often" allowEmpty={false} value={f.frequency} onChange={set('frequency')} options={freqOpts} error={errs.frequency} />
            <SelectField label="Vendor" value={f.vendor} onChange={set('vendor')} options={vendors} placeholder="No vendor" error={errs.vendor} />
            <SelectField label="Project" value={f.project} onChange={set('project')} options={projects} placeholder="Not for a project" error={errs.project} />
            <span />
            <DateField label="Starts" required value={f.start_date} onChange={set('start_date')} error={errs.start_date} />
            <DateField label="Ends" value={f.end_date} min={f.start_date || undefined} onChange={set('end_date')} error={errs.end_date} hint="Leave empty if it continues." />
          </div>
          <div className="autopilot">
            <div className="autopilot-title">Amount and reminders</div>
            <div className="form-2">
              <SelectField label="Amount" allowEmpty={false} value={f.amount_mode} onChange={set('amount_mode')}
                options={[{ value: 'fixed', label: 'Fixed amount' }, { value: 'varies', label: 'Changes every time' }]}
                info="Fixed: each bill is made with this amount. Changes every time: the bill is made blank and you enter the amount when it arrives." />
              {f.amount_mode === 'fixed'
                ? <TextField label="Amount (₹)" kind="decimal" maxLength={12} value={f.default_amount} onChange={set('default_amount')} error={errs.default_amount} />
                : <span className="small muted" style={{ alignSelf: 'center' }}>You get an “Enter amount” reminder for each bill.</span>}
              <TextField label="Due on day" kind="digits" maxLength={2} value={f.due_day} onChange={set('due_day')} error={errs.due_day} hint="1 to 31. Empty = the start date's day. Short months use the last day." />
              <TextField label="Remind me (days before)" kind="digits" maxLength={2} value={f.remind_days_before} onChange={set('remind_days_before')} error={errs.remind_days_before} />
              <SelectField label="Make each bill automatically" allowEmpty={false} value={f.auto_create} onChange={set('auto_create')}
                options={[{ value: 'yes', label: 'Yes, before it is due' }, { value: 'no', label: 'No, I add bills myself' }]} />
              {f.amount_mode === 'fixed' && <SelectField label="Auto-debit" allowEmpty={false} value={f.auto_debit} onChange={set('auto_debit')}
                options={[{ value: 'no', label: 'No' }, { value: 'yes', label: 'Yes, mark paid on the due date' }]}
                info="For bills paid automatically from your account (standing instruction, autopay). Needs a fixed amount." />}
              {f.amount_mode === 'fixed' && f.auto_debit === 'yes' && <SelectField label="Debited by" allowEmpty={false} value={f.auto_debit_method} onChange={set('auto_debit_method')} options={opts(PAY_METHODS)} />}
            </div>
          </div>
          <TextField label="Description" multiline rows={2} value={f.description} onChange={set('description')} error={errs.description} />
          <TextField label="Notes" multiline rows={2} value={f.notes} onChange={set('notes')} error={errs.notes} />
        </div>
      </Modal>

      <Modal open={!!bills} title={d ? `Bills: ${d.title}` : 'Bills'} onClose={() => setBills(null)} width={820} footer={<button className="btn" onClick={() => setBills(null)}>Close</button>}>
        <Async loading={det.loading} error={det.error} hasData={!!d} onRetry={det.retry}>
          {d && <div className="stack-sm">
            <div className="row-between"><span className="muted">{FREQ_LABEL[d.frequency] ?? d.frequency_display} · {d.vendor_name ?? 'no vendor'}{d.next_due ? ` · next due ${fmtDate(d.next_due.due_date)}` : ''}{d.auto_debit ? ' · auto-debit' : ''}</span>
              {manage && d.is_active && <button className="btn btn-sm btn-primary" onClick={() => openEntry('new')}><Plus size={14} /> Add bill</button>}</div>
            {!d.is_active && <Banner kind="warn">This recurring expense was stopped. Existing bills are shown for reference.</Banner>}
            {(d.entries ?? []).length === 0 ? <p className="muted">No bills recorded yet. Add this period's bill when it arrives.</p> : (
              <table className="mini-table"><thead><tr><th>Period</th><th>Amount</th><th>Due</th><th>Payment</th><th></th></tr></thead>
                <tbody>{(d.entries ?? []).map((x) => (
                  <tr key={x.id}><td>{MONTHS[x.month - 1]} {x.year}{x.auto_created && <span className="auto-badge" title="Made automatically">Auto</span>}</td><td>{x.amount == null || x.amount_needed ? <button type="button" className="enter-amount" disabled={!manage} onClick={() => openEntry(x)}>Enter amount</button> : fmtInr(x.amount)}</td><td>{fmtDate(x.due_date)}</td>
                    <td><StatusBadge status={x.payment_status === 'paid' ? 'PAID' : 'UNPAID'} />{x.payment_status === 'paid' && <div className="small muted">{fmtDate(x.payment_date)} · {pretty(x.payment_method)}</div>}</td>
                    <td>{manage && d.is_active && x.payment_status === 'unpaid' && x.amount != null && !x.amount_needed && <>
                      {payDirect && d.vendor && <button type="button" className="btn btn-sm" onClick={() => setDirect({ entry: x, parent: d })}>Direct Pay</button>}
                      <button type="button" className="btn btn-sm" onClick={() => { openEntry(x); setManualEntry(true); setEp({ ...payBlank, payment_status: 'paid', payment_date: today(), payment_method: 'bank_transfer' }); }}>Manual Pay</button>
                    </>}{' '}
                    <span style={{ whiteSpace: 'nowrap' }}>{manage && <><button className="icon-btn" aria-label="Edit bill" onClick={() => openEntry(x)}><Pencil size={15} /></button><button className="icon-btn danger" aria-label="Delete bill" onClick={() => delEntry(x)}><Trash2 size={15} /></button></>}</span></td></tr>))}</tbody></table>)}
          </div>}
        </Async>
      </Modal>

      {direct && <DirectPayDialog source="RECURRING_EXPENSE" targets={[{ id: direct.entry.id, amount: direct.entry.amount ?? '0', name: direct.parent.vendor_name ?? direct.parent.title, vendorId: direct.parent.vendor ?? undefined }]}
        onClose={() => setDirect(null)} onPaid={() => { det.reload(); list.reload(); }} />}
      <Modal guard open={en !== null} title={manualEntry ? 'Manual Pay' : en === 'new' ? 'Add bill' : 'Edit bill'} onClose={() => setEn(null)} width={640}
        footer={<><button className="btn" onClick={() => setEn(null)}>Cancel</button><button className="btn btn-primary" disabled={busy} onClick={saveEntry}>{busy ? 'Saving…' : 'Save'}</button></>}>
        <div className="stack-sm">
          <div className="form-2">
            <SelectField label="Month" allowEmpty={false} value={ef.month} onChange={setE('month')} options={MONTHS.map((m, i) => ({ value: String(i + 1), label: m }))} error={eerrs.month} />
            <TextField label="Year" kind="digits" maxLength={4} value={ef.year} onChange={setE('year')} error={eerrs.year} />
            <TextField label="Amount (₹)" required kind="decimal" maxLength={12} value={ef.amount} onChange={setE('amount')} error={eerrs.amount} />
            <DateField label="Due date" value={ef.due_date} onChange={setE('due_date')} error={eerrs.due_date} />
          </div>
          {entryFailure && <Banner kind="error">{entryFailure}</Banner>}
        <PayFields v={ep} set={(p) => setEp((x) => ({ ...x, ...p }))} errs={eerrs} />
          <TextField label="Notes" multiline rows={2} value={ef.notes} onChange={setE('notes')} error={eerrs.notes} />
          <DocsEdit label="Bill copy" existing={en && en !== 'new' ? en.documents : []} removed={removed} onRemoved={setRemoved} files={files} onFiles={setFiles} />
          {eerrs.recurring_expense && <div className="err">{eerrs.recurring_expense}</div>}
        </div>
      </Modal>
    </div>
  );
}
