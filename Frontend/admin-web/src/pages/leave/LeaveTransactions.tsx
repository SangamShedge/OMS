import { useState } from 'react';
import { PageHeader, Card } from '../../components/Page';
import { Async } from '../../components/EmptyState';
import { DataTable } from '../../components/DataTable';
import { FilterBar, FilterSelect } from '../../components/FilterBar';
import { ToneBadge } from '../../components/Badge';
import { EmployeeFilter } from '../../components/EmployeePicker';
import { useApi } from '../../core/useApi';
import { fmtDateTime, fmtDays } from '../../core/format';
import * as svc from '../../services/leave';
import { TXN_TYPES } from '../../models/leave';
import './leave.css';
import { CapNote } from '../../components/CapNote';

const pretty = (s: string) => s.replace(/_/g, ' ').toLowerCase().replace(/^\w/, (c) => c.toUpperCase());

/** Audit trail of every balance change. Read only. */
export default function LeaveTransactions() {
  const [emp, setEmp] = useState('');
  const [type, setType] = useState('');
  const [txn, setTxn] = useState('');
  const types = useApi(() => svc.leaveTypeList(), []);
  const list = useApi(() => svc.transactionList({ employee_id: emp ? Number(emp) : undefined, leave_type_id: type ? Number(type) : undefined, transaction_type: txn || undefined }), [emp, type, txn]);
  return (
    <div className="leave-page">
      <PageHeader title="Leave history" subtitle="Every change to a leave balance, newest first." />
      <Card flush>
        <FilterBar>
          <EmployeeFilter value={emp} onChange={setEmp} />
          <FilterSelect value={type} onChange={setType} placeholder="All leave types" options={(types.data ?? []).map((t) => ({ value: String(t.id), label: t.name }))} />
          <FilterSelect value={txn} onChange={setTxn} placeholder="All changes" options={TXN_TYPES.map((t) => ({ value: t, label: pretty(t) }))} />
        </FilterBar>
        <Async loading={list.loading} error={list.error} hasData={!!list.data} onRetry={list.retry}><CapNote raw={list.raw} what="leave transactions" hint="Pick an employee or leave type to see the rest." />
          <DataTable rows={list.data ?? []} rowKey={(t) => t.id} emptyTitle="No balance changes yet"
            columns={[
              { header: 'When', render: (t) => fmtDateTime(t.created_at) },
              { header: 'Employee', render: (t) => <><b>{t.employee_name}</b><div className="small muted">{t.employee_code}</div></> },
              { header: 'Leave type', render: (t) => t.leave_type_name },
              { header: 'Change', render: (t) => <ToneBadge tone={t.transaction_type === 'APPROVAL' || t.transaction_type === 'ALLOCATION' ? 'good' : t.transaction_type === 'ADJUSTMENT' || t.transaction_type === 'CARRY_FORWARD' ? 'info' : 'neutral'}>{pretty(t.transaction_type)}</ToneBadge> },
              { header: 'Days', render: (t) => { const n = Number(t.days); return <b>{n > 0 ? '+' : ''}{fmtDays(n)}</b>; } },
              { header: 'Remarks', render: (t) => t.remarks || '—', hideOnMobile: true },
            ]} />
        </Async>
      </Card>
    </div>
  );
}
