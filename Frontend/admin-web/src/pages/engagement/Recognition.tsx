import { useState } from 'react';
import { EyeOff, Eye, Heart } from 'lucide-react';
import { StatusBadge } from '../../components/Badge';
import { DataTable } from '../../components/DataTable';
import { Async } from '../../components/EmptyState';
import { FilterBar, FilterSelect } from '../../components/FilterBar';
import { Avatar } from '../../components/Avatar';
import { Card, PageHeader } from '../../components/Page';
import { ServerPager } from '../../components/ServerPager';
import { ReasonDialog } from '../payroll/ReasonDialog';
import { Tabs } from '../../components/Tabs';
import { useToast } from '../../components/Toast';
import { useApi } from '../../core/useApi';
import { fmtDateTime } from '../../core/format';
import type { Recog } from '../../models/engagement';
import * as svc from '../../services/engagement';
import './engagement.css';

/** Recognition: moderate kudos that people gave each other, and the monthly report. */
export default function Recognition() {
  const [tab, setTab] = useState('feed');
  return (
    <div className="eng-page">
      <PageHeader title="Recognition" subtitle="Kudos that colleagues give each other. Hide anything that should not be shown." />
      <Tabs tabs={[{ id: 'feed', label: 'All kudos' }, { id: 'report', label: 'Monthly report' }]} active={tab} onChange={setTab} />
      <div style={{ marginTop: 14 }}>{tab === 'feed' ? <Feed /> : <Report />}</div>
    </div>
  );
}

function Feed() {
  const toast = useToast();
  const settings = useApi(() => svc.settingsGet(), []);
  const [badge, setBadge] = useState(''); const [hidden, setHidden] = useState(''); const [page, setPage] = useState(1);
  const [hide, setHide] = useState<Recog | null>(null);
  const q = useApi(() => svc.recognitionList({ badge: badge || undefined, hidden: hidden === '' ? undefined : hidden === '1', page }), [badge, hidden, page]);
  async function show(r: Recog) { const res = await svc.recognitionHide(r.id, false); toast.result(res); if (res.ok) q.reload(); }
  return (
    <Card flush>
      <FilterBar>
        <FilterSelect value={badge} onChange={(v) => { setBadge(v); setPage(1); }} placeholder="All badges" options={(settings.data?.badges ?? []).map((b) => ({ value: b.badge, label: b.label }))} />
        <FilterSelect value={hidden} onChange={(v) => { setHidden(v); setPage(1); }} placeholder="Shown and hidden" options={[{ value: '0', label: 'Shown only' }, { value: '1', label: 'Hidden only' }]} />
      </FilterBar>
      <Async loading={q.loading} error={q.error} hasData={!!q.data} onRetry={q.retry}>
        <DataTable rows={q.data?.items ?? []} rowKey={(r) => r.id} emptyTitle="No kudos yet" emptyHint="They appear here as soon as colleagues start giving them."
          columns={[
            { header: 'From → To', render: (r) => <div className="emp-cell"><Avatar name={r.giver.name} src={r.giver.photo} size={30} /><span>{r.giver.name} → <b>{r.receiver.name}</b></span></div> },
            { header: 'Badge', render: (r) => r.badge_label, hideOnMobile: true },
            { header: 'Message', render: (r) => <span>{r.message}{!r.is_public && <span className="muted small"> (private)</span>}{r.is_hidden && <div className="small muted">Hidden{r.hidden_reason ? `: ${r.hidden_reason}` : ''}</div>}</span> },
            { header: 'Likes', render: (r) => <span className="row-actions" style={{ gap: 4 }}><Heart size={13} />{r.likes}</span>, hideOnMobile: true },
            { header: 'When', render: (r) => fmtDateTime(r.created_at), hideOnMobile: true },
            { header: '', render: (r) => (r.is_hidden ? <StatusBadge status="REJECTED" label="Hidden" /> : null) },
          ]}
          actions={[
            { label: 'Hide', icon: <EyeOff size={16} />, inline: true, hidden: (r) => r.is_hidden, onClick: (r) => setHide(r) },
            { label: 'Show again', icon: <Eye size={16} />, inline: true, hidden: (r) => !r.is_hidden, onClick: (r) => void show(r) },
          ]} />
        <ServerPager pagination={q.data?.pagination} page={page} onPage={setPage} noun="kudos" />
      </Async>
      <ReasonDialog open={!!hide} title="Hide this kudos" intro={hide ? <span>{hide.giver.name} → {hide.receiver.name}: “{hide.message}”. It is removed from the feed and from counts.</span> : null} confirmText="Hide" danger
        onClose={() => setHide(null)} onSubmit={(reason) => svc.recognitionHide(hide!.id, true, reason)} onDone={() => { setHide(null); q.reload(); }} />
    </Card>
  );
}

function Report() {
  const now = new Date(); const cur = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const months = Array.from({ length: 12 }, (_, i) => { const d = new Date(now.getFullYear(), now.getMonth() - i, 1); const v = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; return { value: v, label: d.toLocaleString('en-IN', { month: 'long', year: 'numeric' }) }; });
  const [month, setMonth] = useState('');
  const q = useApi(() => svc.recognitionReport(month || cur), [month]);
  const r = q.data;
  const maxB = Math.max(1, ...(r?.badges ?? []).map((b) => b.count));
  const board = (title: string, rows: { employee: { name: string }; count: number }[]) => <Card><h3>{title}</h3>{rows.length === 0 ? <div className="muted">Nobody yet.</div> : <ol className="eng-board">{rows.map((x, i) => <li key={i}><span>{i + 1}. {x.employee.name}</span><b>{x.count}</b></li>)}</ol>}</Card>;
  return (
    <div className="stack">
      <Card flush><FilterBar><FilterSelect value={month} onChange={setMonth} placeholder="This month" options={months.slice(1)} /></FilterBar></Card>
      <Async loading={q.loading} error={q.error} hasData={!!r} onRetry={q.retry}>
        {r && <>
          <div className="var-tiles"><div className="var-tile"><span className="muted small">Kudos given</span><b>{r.total}</b></div></div>
          <div className="perf-grid">{board('Most appreciated', r.top_received)}{board('Most generous', r.top_given)}</div>
          <div className="perf-grid">
            <Card><h3>Badges</h3><div className="dist">{r.badges.map((b) => <div className="dist-row" key={b.badge} style={{ gridTemplateColumns: '130px 1fr 32px' }}><span>{b.label}</span><div className="dist-bar"><i style={{ width: `${(b.count / maxB) * 100}%` }} /></div><b>{b.count}</b></div>)}</div></Card>
            <Card><h3>By department</h3>{r.by_department.length === 0 ? <div className="muted">No data.</div> : <div className="table-wrap"><table className="table small"><tbody>{r.by_department.map((d) => <tr key={d.department}><td>{d.department}</td><td>{d.received}</td></tr>)}</tbody></table></div>}</Card>
          </div>
        </>}
      </Async>
    </div>
  );
}
