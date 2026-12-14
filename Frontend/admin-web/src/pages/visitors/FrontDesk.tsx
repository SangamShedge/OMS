import { useState } from 'react';
import { Download, LogOut, Pencil, Plus, Power } from 'lucide-react';
import { downloadBlob } from '../../core/xlsx';
import { PageHeader, Card } from '../../components/Page';
import { Async } from '../../components/EmptyState';
import { DataTable } from '../../components/DataTable';
import { FilterBar, FilterSelect, SearchBox } from '../../components/FilterBar';
import { DateRangeBar, rangeOf } from '../../components/DateRangeBar';
import type { DateRange } from '../../components/DateRangeBar';
import { ToneBadge } from '../../components/Badge';
import { Avatar } from '../../components/Avatar';
import { useToast } from '../../components/Toast';
import { useConfirm } from '../../components/ConfirmDialog';
import { useApi } from '../../core/useApi';
import { fmtTime, fmtDateTime } from '../../core/format';
import { PURPOSES, PURPOSE_TEXT } from '../../models/visitors';
import type { Visit } from '../../models/visitors';
import * as svc from '../../services/visitors';
import { VisitDialog } from './VisitDialog';

/** /visitors (visitor.manage): who is in the building and today's log. "Inside now" ignores dates and shows everyone still checked in. */
export default function FrontDesk() {
  const toast = useToast(); const confirm = useConfirm();
  const [inside, setInside] = useState(false); const [range, setRange] = useState<DateRange>(rangeOf('today'));
  const [search, setSearch] = useState(''); const [purpose, setPurpose] = useState('');
  const [form, setForm] = useState<Visit | 'new' | null>(null);
  const filters = { search, purpose, ...(inside ? { inside_only: true } : { from_date: range.from_date, to_date: range.to_date }) };
  const list = useApi(() => svc.visitList(filters), [search, purpose, inside, range.from_date, range.to_date]);
  const [dl, setDl] = useState(false);
  /** Excel of exactly what the filters on screen show. */
  async function excel() {
    setDl(true); const r = await svc.visitExcel(filters); setDl(false);
    if (!r.ok || !r.data) { toast.err(r.message || 'Could not create the Excel file.'); return; }
    downloadBlob(r.data.blob, r.data.filename); toast.ok('Excel file downloaded.');
  }
  const rows = list.data ?? [];

  async function out(v: Visit) {
    const r = await svc.visitCheckOut(v.id); toast.result(r); if (r.ok) list.reload();
  }
  async function remove(v: Visit) {
    if (!(await confirm({ title: 'Remove visit', message: `Remove the visit of ${v.visitor_name}? Use this only for a wrong entry.`, confirmText: 'Remove', danger: true }))) return;
    const r = await svc.visitDeactivate(v.id); toast.result(r); if (r.ok) list.reload();
  }

  return (
    <div className="page">
      <PageHeader title="Front desk" subtitle="Check visitors in and out. Everyone inside the building is one tap away."
        actions={<>
          <button className="btn" disabled={dl} onClick={excel}><Download size={16} /> {dl ? 'Preparing…' : 'Download Excel'}</button>
          <button className="btn btn-primary" onClick={() => setForm('new')}><Plus size={16} /> Check in visitor</button>
        </>} />
      <Card flush>
        <FilterBar>
          <div className="segmented" role="group" aria-label="Show">
            <button className={!inside ? 'active' : ''} aria-pressed={!inside} onClick={() => setInside(false)}>Visit log</button>
            <button className={inside ? 'active' : ''} aria-pressed={inside} onClick={() => setInside(true)}>Inside now</button>
          </div>
          {!inside && <DateRangeBar value={range} onChange={setRange} />}
          <SearchBox onSearch={setSearch} placeholder="Search name, mobile, company or code" />
          <FilterSelect value={purpose} onChange={setPurpose} placeholder="Any purpose" options={PURPOSES.map((p) => ({ value: p, label: PURPOSE_TEXT[p] }))} />
        </FilterBar>
        <Async loading={list.loading} error={list.error} hasData={!!list.data} onRetry={list.retry}>
          <DataTable rows={rows} rowKey={(v) => v.id} onRowClick={(v) => setForm(v)}
            emptyTitle={inside ? 'Nobody is inside right now' : 'No visits in this period'} emptyHint="Use “Check in visitor” when someone arrives." emptyAction={{ label: 'Check in visitor', onClick: () => setForm('new') }}
            columns={[
              { header: 'Visitor', render: (v) => <div className="row"><Avatar name={v.visitor_name} src={v.photo} size={34} zoom /><div><b>{v.visitor_name}</b>{v.visitor_count > 1 && <span className="muted"> +{v.visitor_count - 1}</span>}<div className="small muted">{v.visitor_mobile}{v.visitor_company ? ` · ${v.visitor_company}` : ''}</div></div></div> },
              { header: 'Purpose', render: (v) => PURPOSE_TEXT[v.purpose] ?? v.purpose, hideOnMobile: true },
              { header: 'Meeting', render: (v) => v.host?.full_name ?? '—', hideOnMobile: true },
              { header: 'In', render: (v) => <span title={fmtDateTime(v.check_in_at)}>{fmtTime(v.check_in_at)}</span> },
              { header: 'Out', render: (v) => v.is_inside ? <ToneBadge tone="good">Inside</ToneBadge> : <span title={fmtDateTime(v.check_out_at)}>{fmtTime(v.check_out_at)}</span> },
              { header: 'Badge', render: (v) => v.badge_number || '—', hideOnMobile: true },
            ]}
            actions={[
              { label: 'Check out', icon: <LogOut size={16} />, inline: true, hidden: (v) => !v.is_inside, onClick: out },
              { label: 'Edit', icon: <Pencil size={16} />, onClick: (v) => setForm(v) },
              { label: 'Remove', icon: <Power size={16} />, danger: true, onClick: remove },
            ]} />
        </Async>
      </Card>
      <VisitDialog open={form !== null} visit={form === 'new' ? null : form} onClose={() => setForm(null)} onSaved={() => { setForm(null); list.reload(); }} />
    </div>
  );
}
