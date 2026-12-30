import { useState } from 'react';
import { Pencil, Plus, Power } from 'lucide-react';
import { PageHeader, Card } from '../../components/Page';
import { Async } from '../../components/EmptyState';
import { DataTable } from '../../components/DataTable';
import { ToneBadge } from '../../components/Badge';
import { Modal } from '../../components/Modal';
import { CheckField, TextField, Toggle } from '../../components/Field';
import { useToast } from '../../components/Toast';
import { useConfirm } from '../../components/ConfirmDialog';
import { useApi } from '../../core/useApi';
import { fieldErrors } from '../../core/helpers';
import { fmtDays } from '../../core/format';
import type { FieldErrors } from '../../models/common';
import type { LeaveType } from '../../models/leave';
import { EMPLOYMENT_TYPES } from '../../models/employees';
import { InfoTip } from '../../components/InfoTip';
import * as svc from '../../services/leave';
import './leave.css';

const blank = { name: '', code: '', description: '', days: '0', paid: true, prorate: false, carry: false, max: '', back: '0', types: [] as string[] };

/** Leave types. The list only returns ACTIVE types (backend), so a deactivated type disappears from here. */
export default function LeaveTypes() {
  const toast = useToast();
  const confirm = useConfirm();
  const list = useApi(() => svc.leaveTypeList(), []);
  const [edit, setEdit] = useState<LeaveType | 'new' | null>(null);
  const [f, setF] = useState(blank);
  const [errs, setErrs] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof typeof blank>(k: K) => (v: (typeof blank)[K]) => setF((p) => ({ ...p, [k]: v }));

  function open(t: LeaveType | 'new') {
    setEdit(t); setErrs({});
    setF(t === 'new' ? blank : { name: t.name, code: t.code, description: t.description ?? '', days: String(Number(t.annual_allocation)), paid: t.is_paid, prorate: !!t.prorate_for_joiners, carry: !!t.carry_forward_enabled, max: t.max_carry_forward_days == null ? '' : String(Number(t.max_carry_forward_days)), back: String(t.backdate_days ?? 0), types: t.employment_types ?? [] });
  }
  async function save() {
    const e: FieldErrors = {};
    if (!f.name.trim()) e.name = 'Name is required.';
    if (!f.code.trim()) e.code = 'Code is required.';
    if (f.days === '') e.annual_allocation = 'Enter the days per year (0 or more).';
    setErrs(e); if (Object.keys(e).length) return;
    const body = { employment_types: f.types, carry_forward_enabled: f.carry, max_carry_forward_days: f.carry && f.max !== '' ? Number(f.max).toFixed(2) : null, name: f.name.trim(), code: f.code.trim(), description: f.description.trim(), annual_allocation: Number(f.days).toFixed(2), is_paid: f.paid, prorate_for_joiners: f.prorate, backdate_days: Math.min(365, Number(f.back) || 0) };
    setBusy(true);
    const r = edit === 'new' ? await svc.leaveTypeCreate(body) : await svc.leaveTypeUpdate((edit as LeaveType).id, body);
    setBusy(false);
    if (!r.ok) { setErrs(fieldErrors(r)); toast.result(r); return; }
    toast.result(r); setEdit(null); list.reload();
  }
  async function deactivate(t: LeaveType) {
    if (!(await confirm({ title: 'Deactivate leave type', message: `Deactivate "${t.name}"? Employees can no longer apply for it. Existing balances and applications are kept.`, confirmText: 'Deactivate', danger: true }))) return;
    const r = await svc.leaveTypeDeactivate(t.id);
    toast.result(r); if (r.ok) list.reload();
  }

  return (
    <div className="leave-page">
      <PageHeader title="Leave types" subtitle="Create types first, then give everyone a yearly balance on the Leave balances page."
        actions={<button className="btn btn-primary" onClick={() => open('new')}><Plus size={16} /> Add leave type</button>} />
      <Card flush>
        <Async loading={list.loading} error={list.error} hasData={!!list.data} onRetry={list.retry}>
          <DataTable rows={list.data ?? []} rowKey={(t) => t.id}
            emptyTitle="No leave types yet" emptyHint="Without a leave type, employees cannot apply for leave." emptyAction={{ label: 'Add leave type', onClick: () => open('new') }}
            columns={[
              { header: 'Name', render: (t) => <b>{t.name}</b> },
              { header: 'Code', render: (t) => t.code },
              { header: 'Days per year', render: (t) => fmtDays(Number(t.annual_allocation)) },
              { header: 'Pay', render: (t) => <ToneBadge tone={t.is_paid ? 'good' : 'neutral'}>{t.is_paid ? 'Paid' : 'Unpaid'}</ToneBadge> },
              { header: 'Carry forward', render: (t) => (t.carry_forward_enabled ? <ToneBadge tone="info">{t.max_carry_forward_days == null ? 'No limit' : `Up to ${fmtDays(Number(t.max_carry_forward_days))}`}</ToneBadge> : <span className="muted">No</span>), hideOnMobile: true },
              { header: 'For', render: (t) => (t.employment_types?.length ? t.employment_types.map((x) => EMPLOYMENT_TYPES.find((e) => e.value === x)?.label ?? x).join(', ') : <span className="muted">Everyone</span>), hideOnMobile: true },
              { header: 'Past dates', render: (t) => (t.backdate_days ? `Up to ${t.backdate_days} days back` : <span className="muted">From today</span>), hideOnMobile: true },
              { header: 'Description', render: (t) => t.description || '—', hideOnMobile: true },
            ]}
            actions={[
              { label: 'Edit', icon: <Pencil size={16} />, inline: true, onClick: open },
              { label: 'Deactivate', icon: <Power size={16} />, danger: true, onClick: deactivate },
            ]} />
        </Async>
      </Card>
      <Modal guard open={edit !== null} title={edit === 'new' ? 'Add leave type' : 'Edit leave type'} onClose={() => setEdit(null)} width={520}
        footer={<><button className="btn" onClick={() => setEdit(null)}>Cancel</button><button className="btn btn-primary" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save'}</button></>}>
        <div className="stack">
          <div className="two-col">
            <TextField label="Name" value={f.name} onChange={set('name')} required error={errs.name} maxLength={100} />
            <TextField label="Code" value={f.code} onChange={set('code')} required error={errs.code} kind="upper-alnum" maxLength={10} hint="Short, for example CL." />
          </div>
          <TextField label="Days per year" kind="digits" maxLength={3} value={f.days} onChange={set('days')} error={errs.annual_allocation}
            hint={edit !== 'new' ? 'Changing this does not change balances that already exist. Use Adjust on the balances page for that.' : 'Given to each employee when you initialize balances.'} />
          <TextField label="Description" value={f.description} onChange={set('description')} multiline rows={2} maxLength={250} error={errs.description} />
          <TextField label="Can apply up to … days back" kind="digits" maxLength={3} value={f.back} onChange={set('back')} error={errs.backdate_days}
            info="How far in the past an employee can apply for this leave from the app. For example 7 for sick leave, so a sick day last week can still be applied. 0 = only from today. Dates inside a payroll that is already finalised are always refused. HR can apply for any past date this year with Apply for employee." />
          <div className="field">
            <label>Who can use this leave <InfoTip>Tick the employment types that get this leave. Leave all unticked for everyone. Others cannot apply and get no balance. Comp-off is never limited.</InfoTip></label>
            <div className="row-actions">{EMPLOYMENT_TYPES.map((t) => <CheckField key={t.value} label={t.label} checked={f.types.includes(t.value)}
              onChange={(v) => set('types')(v ? [...f.types, t.value] : f.types.filter((x) => x !== t.value))} />)}</div>
            <span className="hint">{f.types.length ? `Only ${f.types.map((x) => EMPLOYMENT_TYPES.find((t) => t.value === x)?.label.toLowerCase()).join(', ')}.` : 'Everyone.'}</span>
          </div>
          <Toggle label="Carry forward unused days" hint="At year end, unused days move to the next year's balance as its opening balance." checked={f.carry} onChange={set('carry')} />
          {f.carry && <TextField label="Most days to carry" kind="digits" maxLength={3} value={f.max} onChange={set('max')} error={errs.max_carry_forward_days} hint="Leave empty for no limit. Days above this lapse." />}
          <CheckField label="Pro-rate for mid-year joiners" checked={f.prorate} onChange={set('prorate')} />
          <Toggle label="Paid leave" hint="Unpaid leave is not paid in payroll." checked={f.paid} onChange={set('paid')} />
        </div>
      </Modal>
    </div>
  );
}
