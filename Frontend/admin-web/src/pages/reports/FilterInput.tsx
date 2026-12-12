import { workCategoryOptions } from '../../services/worklog';
import { SelectField, TextField, DateField, Toggle } from '../../components/Field';
import { EmployeeSelect } from '../../components/EmployeePicker';
import { useApi } from '../../core/useApi';
import * as emp from '../../services/employees';
import * as acc from '../../services/accounts';
import * as leave from '../../services/leave';
import * as biz from '../../services/business';
import * as hd from '../../services/helpdesk';
import * as assets from '../../services/assets';
import type { ReportFilter, ReportData } from '../../models/reports';
import { nice } from '../dashboard/cards/charts';

export type FVal = string | boolean;

const LABELS: Record<string, string> = {
  from_date: 'From', to_date: 'To', employee_id: 'Employee', department_id: 'Department', branch_id: 'Branch', designation_id: 'Designation',
  leave_type_id: 'Leave type', payroll_run_id: 'Pay run', month: 'Month', search: 'Search', view: 'View', status: 'Status', payment_status: 'Payment status',
  late_only: 'Late only', early_only: 'Left early only', overtime_only: 'Overtime only', requires_review: 'Needs review', remote_only: 'Remote only',
  overdue_only: 'Overdue only', include_undated: 'Include rows without a due date', unassigned_only: 'Unassigned only', assigned_to_id: 'Assigned to', assignee_id: 'Assignee',
  access_role_id: 'Access role', employment_status: 'Employment status', client_id: 'Client', project_id: 'Project', vendor_id: 'Vendor', project_status: 'Project status',
  payment_type: 'Payment type', group_by: 'Group by', purpose: 'Purpose', host_id: 'Host', still_inside: 'Still inside only', warranty_expiring_days: 'Warranty ends within (days)', category_id: 'Category', category: 'Category', source: 'Source', stage: 'Stage',
};
export const filterLabel = (k: string) => LABELS[k] ?? nice(k.replace(/_id$/, '').replace(/_only$/, ' only'));

type Opt = { value: string; label: string };
/** A list-backed drop-down. Loads its list only when this filter is on screen. */
function ListSelect({ label, value, onChange, load, name }: { label: string; value: string; onChange: (v: string) => void; load: () => Promise<unknown>; name: (x: never) => string }) {
  const q = useApi(load as never, []);
  const rows = ((q.data as unknown as { id: number }[] | null) ?? []);
  const options: Opt[] = rows.map((r) => ({ value: String(r.id), label: name(r as never) }));
  return <SelectField label={label} value={value} onChange={onChange} options={options} placeholder="Any" />;
}

/** One filter box, chosen by the filter's type from reports/list/. Unknown types fall back to a text box. */
export function FilterInput({ f, value, onChange, data }: { f: ReportFilter; value: FVal; onChange: (v: FVal) => void; data?: ReportData | null }) {
  const label = filterLabel(f.key); const str = typeof value === 'string' ? value : '';
  const set = (v: string) => onChange(v);
  switch (f.type) {
    case 'date': return <DateField label={label} value={str} onChange={set} />;
    case 'month': return <div className="field"><label>{label}</label><input type="month" className="input" value={str} onChange={(e) => set(e.target.value)} /></div>;
    case 'bool': return <div className="field" style={{ justifyContent: 'flex-end' }}><Toggle label={label} checked={value === true} onChange={(v) => onChange(v)} /></div>;
    case 'text': return <TextField label={label} value={str} onChange={set} placeholder="Type to search" maxLength={100} />;
    case 'choice': return <SelectField label={label} value={str} onChange={set} placeholder="Any" allowEmpty={f.key !== 'view'}
      options={(f.options ?? []).map((o) => typeof o === 'string' ? { value: o, label: nice(o) } : o)} />;
    case 'employee': return <EmployeeSelect labelText={label} value={str} onChange={set} placeholder="Anyone" activeOnly={false} />;
    case 'department': return <ListSelect label={label} value={str} onChange={set} load={() => emp.departmentList({ is_active: true })} name={(x: { name: string }) => x.name} />;
    case 'designation': return <ListSelect label={label} value={str} onChange={set} load={() => emp.designationList({ is_active: true })} name={(x: { name: string }) => x.name} />;
    case 'branch': return <ListSelect label={label} value={str} onChange={set} load={() => acc.branchList({ is_active: true }) as never} name={(x: { name: string }) => x.name} />;
    case 'access_role': return <ListSelect label={label} value={str} onChange={set} load={() => acc.accessRoleList({ is_active: true }) as never} name={(x: { name: string }) => x.name} />;
    case 'leave_type': return <ListSelect label={label} value={str} onChange={set} load={() => leave.leaveTypeList() as never} name={(x: { name: string }) => x.name} />;
    case 'client': return <ListSelect label={label} value={str} onChange={set} load={() => biz.clientList() as never} name={(x: { client_name: string }) => x.client_name} />;
    case 'project': return <ListSelect label={label} value={str} onChange={set} load={() => biz.projectList() as never} name={(x: { project_name: string }) => x.project_name} />;
    case 'vendor': return <ListSelect label={label} value={str} onChange={set} load={() => biz.vendorList() as never} name={(x: { vendor_name: string }) => x.vendor_name} />;
    case 'asset_category': return <ListSelect label={label} value={str} onChange={set} load={() => assets.categoryList()} name={(x: { name: string }) => x.name} />;
    case 'number': return <TextField label={label} kind="digits" maxLength={4} value={str} onChange={set} placeholder="Any" />;
    case 'work_category':
    case 'worklog_category': return <ListSelect label={label} value={str} onChange={set}
      load={async () => { const result = await workCategoryOptions(); return { ...result, data: result.data?.categories ?? null }; }}
      name={(item: { name: string }) => item.name} />;
    case 'ticket_category': return <ListSelect label={label} value={str} onChange={set} load={() => hd.categoryOptions()} name={(x: { name: string }) => x.name} />;
    case 'payroll_run': return <SelectField label={label} value={str} onChange={set} placeholder="Latest run"
      options={(data?.runs ?? []).map((r) => ({ value: String(r.id), label: r.label ?? `${r.period_start ?? ''} – ${r.period_end ?? ''}${r.status ? ` (${nice(String(r.status))})` : ''}` }))} />;
    default: return <TextField label={label} value={str} onChange={set} />;
  }
}
