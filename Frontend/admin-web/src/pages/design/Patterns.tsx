import { useState } from 'react';
import { Pencil, Plus, Power, Users } from 'lucide-react';
import { PageHeader, Card, Banner } from '../../components/Page';
import { DataTable } from '../../components/DataTable';
import { FilterBar, ScopeSwitch, SearchBox } from '../../components/FilterBar';
import { ActiveBadge, StatusBadge } from '../../components/Badge';
import { StatCard, BarCard, DonutCard, LineCard } from '../../components/Charts';
import { EmptyState, ErrorState, Skeleton } from '../../components/EmptyState';
import { TextField, SelectField, Toggle } from '../../components/Field';
import { useToast } from '../../components/Toast';

const rows = [
  { id: 1, name: 'Asha Patil', dept: 'Sales', on: true }, { id: 2, name: 'Ravi Kumar', dept: 'Support', on: true },
  { id: 3, name: 'Meera Shah', dept: 'Finance', on: false },
];
const bars = [{ name: 'Sales', value: 12 }, { name: 'Support', value: 8 }, { name: 'Finance', value: 5 }, { name: 'HR', value: 3 }];
const line = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'].map((name, i) => ({ name, value: [8, 11, 9, 14, 12][i] }));

/** Static reference screen for every shared pattern (dev builds only). */
export default function Patterns() {
  const toast = useToast();
  const [scope, setScope] = useState('all');
  return (
    <div className="stack">
      <PageHeader title="Design patterns" subtitle="Every shared building block, with fixture data." actions={<button className="btn btn-primary"><Plus size={16} /> Primary action</button>} />
      <div className="row"><StatCard icon={Users} label="Employees" value={28} /><StatCard icon={Users} label="Active" value={25} tone="ok" /><StatCard icon={Users} label="Pending" value={3} tone="warn" /></div>
      <Card flush>
        <FilterBar><SearchBox onSearch={() => undefined} /><ScopeSwitch options={[{ value: 'all', label: 'Everyone' }, { value: 'team', label: 'My team' }, { value: 'self', label: 'Mine' }]} value={scope} onChange={setScope} /></FilterBar>
        <DataTable rows={rows} rowKey={(r) => r.id} onRowClick={() => toast.ok('Row clicked')}
          columns={[{ header: 'Name', render: (r) => <b>{r.name}</b> }, { header: 'Department', render: (r) => r.dept }, { header: 'Status', render: (r) => <ActiveBadge active={r.on} /> }]}
          actions={[{ label: 'Edit', icon: <Pencil size={16} />, inline: true, onClick: () => toast.ok('Edit') }, { label: 'Deactivate', icon: <Power size={16} />, danger: true, onClick: () => toast.err('Cannot deactivate') }]} />
      </Card>
      <div className="row">{['PENDING', 'APPROVED', 'REJECTED', 'INFO', 'DRAFT'].map((s) => <StatusBadge key={s} status={s} />)}</div>
      <div className="row" style={{ alignItems: 'stretch' }}><div style={{ flex: 1, minWidth: 300 }}><BarCard title="Bar" data={bars} /></div><div style={{ flex: 1, minWidth: 300 }}><DonutCard title="Donut" data={bars} total={28} /></div><div style={{ flex: 1, minWidth: 300 }}><LineCard title="Line" data={line} /></div></div>
      <Card><div className="stack"><Banner kind="info">Info banner</Banner><Banner kind="warn">Warning banner</Banner><Banner kind="error">Error banner</Banner><Banner kind="success">Success banner</Banner>
        <TextField label="Text field" value="" onChange={() => undefined} hint="Hint text" /><TextField label="With error" value="x" onChange={() => undefined} error="This field is required." />
        <SelectField label="Select" value="" onChange={() => undefined} options={[{ value: '1', label: 'One' }]} /><Toggle label="Toggle" checked onChange={() => undefined} /></div></Card>
      <div className="row" style={{ alignItems: 'stretch' }}><Card><EmptyState title="Empty state" hint="Shown when a list has no rows." /></Card><Card><ErrorState message="Network problem." onRetry={() => undefined} /></Card><Card><Skeleton /></Card></div>
    </div>
  );
}
