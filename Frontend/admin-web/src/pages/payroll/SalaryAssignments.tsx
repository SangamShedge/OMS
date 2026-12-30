import { ImportDialog } from '../imports/ImportDialog';
import { useMemo, useState } from 'react';
import { Download, Layers, Pencil, Plus, Repeat, XCircle } from 'lucide-react';
import { PageHeader, Card, Banner } from '../../components/Page';
import { Async } from '../../components/EmptyState';
import { DataTable } from '../../components/DataTable';
import { FilterBar, FilterSelect } from '../../components/FilterBar';
import { EmployeeFilter } from '../../components/EmployeePicker';
import { Guide } from '../../components/Guide';
import { ToneBadge } from '../../components/Badge';
import { Modal } from '../../components/Modal';
import { DateField } from '../../components/Field';
import { useToast } from '../../components/Toast';
import { useAuth } from '../../core/auth';
import { useApi } from '../../core/useApi';
import { fieldErrors } from '../../core/helpers';
import { apiDate, fmtDate } from '../../core/format';
import type { FieldErrors } from '../../models/common';
import type { SalaryAssignment } from '../../models/payroll';
import * as svc from '../../services/payroll';
import { AssignDialog, BulkAssignDialog, PackageText, ReviseDialog } from './salaryShared';
import './payroll.css';
import { CapNote } from '../../components/CapNote';

const today = apiDate(new Date());

/** Payroll → Salary assignments: who is on which salary structure (and package), with revise / close actions. */
export default function SalaryAssignments() {
  const toast = useToast();
  const { can } = useAuth();
  const canEdit = can('salary.assign');
  const [importing, setImporting] = useState(false);
  const [emp, setEmp] = useState('');
  const [view, setView] = useState('current');
  const list = useApi(() => svc.assignmentList({ employee_id: emp ? Number(emp) : undefined, as_of_date: view === 'current' ? today : undefined }), [emp, view]);
  const structures = useApi(() => svc.structureList(), []);
  const rows = list.data ?? [];
  const noStructures = !!structures.data && structures.data.filter((s) => s.is_active).length === 0;

  const [dialog, setDialog] = useState<null | 'one' | 'bulk'>(null);
  const [editing, setEditing] = useState<SalaryAssignment | null>(null);
  const [revising, setRevising] = useState<SalaryAssignment | null>(null);
  const [picked, setPicked] = useState<number[]>([]);
  const [closing, setClosing] = useState(false);
  const [closeOn, setCloseOn] = useState(''); const [closeErr, setCloseErr] = useState<FieldErrors>({}); const [busy, setBusy] = useState(false);
  const toggle = (id: number) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const done = () => { setDialog(null); setEditing(null); setRevising(null); list.reload(); };
  const closable = useMemo(() => rows.filter((a) => !a.effective_to || a.effective_to >= today), [rows]);

  async function closeSelected() {
    if (!closeOn) { setCloseErr({ effective_to: 'Choose the last day of this salary.' }); return; }
    setBusy(true);
    const r = await svc.assignmentBulkClose(picked, closeOn);
    setBusy(false); toast.result(r);
    if (r.ok) { setClosing(false); setPicked([]); list.reload(); } else setCloseErr(fieldErrors(r));
  }

  return (
    <div className="page payroll-page">
      <PageHeader title="Salary assignments" subtitle="Who is paid on which salary structure."
        actions={canEdit ? <>
          {picked.length > 0 && <button className="btn" onClick={() => { setCloseOn(''); setCloseErr({}); setClosing(true); }}><XCircle size={16} /> End {picked.length} selected</button>}
          <button className="btn" onClick={() => setImporting(true)} disabled={noStructures}><Download size={16} /> Import salaries</button>
          <button className="btn" onClick={() => setDialog('bulk')} disabled={noStructures}><Layers size={16} /> Assign to many</button>
          <button className="btn btn-primary" onClick={() => setDialog('one')} disabled={noStructures}><Plus size={16} /> Assign salary</button>
        </> : undefined} />
      <div className="stack">
        <Guide title="How salary assignment works">
          <ol>
            <li>An employee needs a salary assignment before payroll can pay them. Without one, payroll skips them with the message "No salary assignment".</li>
            <li>Each assignment starts on a <b>pay cycle start date</b> and cannot overlap another one for the same employee.</li>
            <li>To give a raise, use <b>Revise salary</b>. It ends the old salary the day before and starts the new one, so history is kept.</li>
            <li>The agreed package is shown in <b>LPA</b> (lakhs per annum) with the monthly gross beneath it.</li>
          </ol>
        </Guide>
        {noStructures && <Banner kind="warn">There is no active salary structure yet. Create one under Salary structures first.</Banner>}
        <Card flush>
          <FilterBar>
            <EmployeeFilter value={emp} onChange={setEmp} />
            <FilterSelect value={view} onChange={setView} placeholder="" options={[{ value: 'current', label: 'Running today' }, { value: 'all', label: 'All history' }]} />
          </FilterBar>
          <Async loading={list.loading} error={list.error} hasData={!!list.data} onRetry={list.retry}><CapNote raw={list.raw} what="salary assignments" hint="Pick an employee or date to see the rest." />
            <DataTable rows={rows} rowKey={(a) => a.id} emptyTitle="No salary assignments" emptyHint={view === 'current' ? 'No one has a salary running today. Try "All history", or assign a salary.' : 'Assign a salary structure to an employee.'}
              columns={[
                ...(canEdit ? [{ header: '', className: 'check-col', render: (a: SalaryAssignment) => <input type="checkbox" aria-label={`Select ${a.employee_name}`} checked={picked.includes(a.id)} disabled={!!a.effective_to && a.effective_to < today} onChange={() => toggle(a.id)} /> }] : []),
                { header: 'Employee', render: (a) => <div><b>{a.employee_name}</b><div className="small muted">{a.employee_code}</div></div> },
                { header: 'Structure', render: (a) => a.salary_structure_name },
                { header: 'Package', render: (a) => <PackageText a={a} /> },
                { header: 'From', render: (a) => fmtDate(a.effective_from) },
                { header: 'To', render: (a) => (a.effective_to ? fmtDate(a.effective_to) : <ToneBadge tone="info">Open-ended</ToneBadge>) },
                { header: 'Reason', render: (a) => a.reason ?? '—', hideOnMobile: true },
              ]}
              actions={canEdit ? [
                { label: 'Revise salary', icon: <Repeat size={16} />, hidden: (a) => !!a.effective_to && a.effective_to < today, onClick: (a) => setRevising(a) },
                { label: 'Edit', icon: <Pencil size={16} />, inline: true, onClick: (a) => setEditing(a) },
              ] : []} />
          </Async>
        </Card>
        {picked.length === 0 && closable.length > 0 && canEdit && <div className="small muted">Tick rows to end several salaries on one date.</div>}
      </div>
      <AssignDialog open={dialog === 'one' || !!editing} edit={editing} structures={structures.data ?? []} assignments={list.data ?? []} onClose={() => { setDialog(null); setEditing(null); }} onDone={done} />
      <BulkAssignDialog open={dialog === 'bulk'} structures={structures.data ?? []} onClose={() => setDialog(null)} onDone={done} />
      <ReviseDialog current={revising} structures={structures.data ?? []} onClose={() => setRevising(null)} onDone={done} />
      <Modal open={closing} title="End selected salaries" onClose={() => setClosing(false)} width={460}
        footer={<><button className="btn" onClick={() => setClosing(false)}>Cancel</button><button className="btn btn-primary" disabled={busy} onClick={closeSelected}>{busy ? 'Saving…' : 'End salaries'}</button></>}>
        <div className="stack-sm">
          <Banner kind="warn">{picked.length} salary assignment(s) will stop after the date below. Those employees will not be paid by payroll after that date until a new salary is assigned.</Banner>
          <DateField label="Last day on this salary" value={closeOn} onChange={setCloseOn} required error={closeErr.effective_to} />
        </div>
      </Modal>
      {importing && <ImportDialog kind="SALARY" onClose={() => setImporting(false)} onFinished={() => list.reload()} />}
    </div>
  );
}
