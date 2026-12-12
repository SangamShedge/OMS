import { useEffect, useState } from 'react';
import { LogIn, LogOut, RefreshCw } from 'lucide-react';
import { DataTable } from '../../components/DataTable';
import { Async } from '../../components/EmptyState';
import { SearchBox } from '../../components/FilterBar';
import { Banner, Card, PageHeader } from '../../components/Page';
import { useToast } from '../../components/Toast';
import { fmtDate, fmtTime } from '../../core/format';
import { explain } from '../../core/helpers';
import { useApi } from '../../core/useApi';
import type { DeskCounts, GatePass } from '../../models/gatepass';
import * as svc from '../../services/gatepass';
import { PassDetailDialog, PassStatus, passTimes } from './shared';

const SECTIONS: { id: string; label: string; key?: keyof DeskCounts }[] = [
  { id: 'ALL', label: 'Everyone today' },
  { id: 'EXPECTED', label: 'Expected to leave', key: 'expected' },
  { id: 'OUT', label: 'Out now', key: 'out' },
  { id: 'RETURNED', label: 'Returned', key: 'returned' },
];

/** Desk screen (security / reception, batch 27): today only, counters, Mark out / Mark in. Refreshes every 45 s. */
export default function GatePassDesk() {
  const toast = useToast();
  const [section, setSection] = useState('ALL');
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState<number | null>(null);
  const [open, setOpen] = useState<number | null>(null);
  const list = useApi(() => svc.deskList(section, search), [section, search]);
  useEffect(() => {
    const t = window.setInterval(() => { if (document.visibilityState === 'visible') void list.reload(); }, 45000);
    return () => window.clearInterval(t);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [section, search]);
  const counts = list.raw.counts as DeskCounts | undefined;
  const tracking = list.raw.exit_tracking as string | undefined;

  async function mark(p: GatePass, dir: 'out' | 'in') {
    setBusy(p.id);
    const r = dir === 'out' ? await svc.deskMarkOut(p.id) : await svc.deskMarkIn(p.id);
    setBusy(null);
    if (!r.ok) { toast.err(explain(r)); return; }
    toast.result(r);
    void list.reload();
  }

  return <div className="page stack">
    <PageHeader title="Gate pass desk" subtitle={`Today${list.raw.date ? `, ${fmtDate(String(list.raw.date))}` : ''}. Mark people out when they leave and in when they come back.`}
      actions={<button className="btn" onClick={() => void list.retry()}><RefreshCw size={16} /> Refresh</button>} />
    {tracking && tracking !== 'DESK' && <Banner kind="warn">Exit tracking is set to {tracking === 'SELF' ? 'the employee app' : 'off'}, so the desk cannot mark passes. Change it in Gate pass settings.</Banner>}
    <div className="counter-grid">
      {SECTIONS.filter((s) => s.key).map((s) => <button key={s.id} type="button" className={`counter-tile ${section === s.id ? 'active' : ''}`} onClick={() => setSection(section === s.id ? 'ALL' : s.id)}>
        <b>{counts?.[s.key!] ?? '–'}</b><span className="small muted">{s.label}</span></button>)}
      <div className={`counter-tile ${counts?.overdue ? 'bad' : ''}`}><b>{counts?.overdue ?? '–'}</b><span className="small muted">Overdue</span></div>
    </div>
    <Card><div className="row-between">
      <div className="segmented" role="group" aria-label="Section">
        {SECTIONS.map((s) => <button key={s.id} className={section === s.id ? 'active' : ''} aria-pressed={section === s.id} onClick={() => setSection(s.id)}>{s.label}</button>)}
      </div>
      <SearchBox onSearch={setSearch} placeholder="Name or pass number" />
    </div></Card>
    <Card flush>
      <Async loading={list.loading} error={list.error} hasData={!!list.data} onRetry={list.retry}>
        <DataTable rows={list.data ?? []} rowKey={(r) => r.id} pageSize={100} onRowClick={(r) => setOpen(r.id)} emptyTitle="Nobody here right now"
          columns={[
            { header: 'Employee', render: (r) => <div><b>{r.employee.name}</b><div className="small muted">{r.employee.employee_code} · {r.pass_number}</div></div> },
            { header: 'Planned', render: (r) => passTimes(r) },
            { header: 'Out at', render: (r) => r.movement.actual_out_at ? fmtTime(r.movement.actual_out_at) : '—' },
            { header: 'Back at', render: (r) => r.movement.actual_in_at ? fmtTime(r.movement.actual_in_at) : '—' },
            { header: 'Status', render: (r) => <PassStatus pass={r} /> },
            { header: '', render: (r) => <div className="row-actions" onClick={(e) => e.stopPropagation()}>
              {r.actions.can_mark_out && <button className="btn btn-sm btn-primary" disabled={busy === r.id} onClick={() => void mark(r, 'out')}><LogOut size={15} /> Mark out</button>}
              {r.actions.can_mark_in && <button className="btn btn-sm btn-primary" disabled={busy === r.id} onClick={() => void mark(r, 'in')}><LogIn size={15} /> Mark in</button>}
            </div> },
          ]} />
      </Async>
    </Card>
    {open != null && <PassDetailDialog id={open} onClose={() => setOpen(null)} />}
  </div>;
}
