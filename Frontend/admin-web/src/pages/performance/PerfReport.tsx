import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Async } from '../../components/EmptyState';
import { FilterBar, FilterSelect } from '../../components/FilterBar';
import { StatusBadge } from '../../components/Badge';
import { Card, PageHeader } from '../../components/Page';
import { useApi } from '../../core/useApi';
import { encodeId } from '../../core/idcode';
import { REVIEW_STATUS } from '../../models/performance';
import type { ReviewStatus } from '../../models/performance';
import * as svc from '../../services/performance';
import { Stars } from './Stars';
import './perf.css';

export default function PerfReport() {
  const nav = useNavigate();
  const cycles = useApi(() => svc.cycleList(), []);
  const [cycle, setCycle] = useState('');
  const use = cycle || String(cycles.data?.[0]?.id ?? '');
  useEffect(() => { /* default to the latest cycle */ }, []);
  const q = useApi(() => (use ? svc.report(Number(use)) : Promise.resolve({ ok: true, status: 200, message: '', data: null, errors: {}, raw: {} })), [use]);
  const r = q.data;
  const max = r ? Math.max(1, ...Object.values(r.final_rating_distribution)) : 1;
  return (
    <div className="perf-page">
      <PageHeader title="Performance report" subtitle="How a cycle is going, and how ratings are spread." />
      <Card flush><FilterBar><FilterSelect value={cycle} onChange={setCycle} placeholder="Latest cycle" options={(cycles.data ?? []).map((c) => ({ value: String(c.id), label: c.name }))} /></FilterBar></Card>
      {!use && !cycles.loading ? <Card>No cycles yet. Create one on the Cycles tab.</Card> : (
        <Async loading={q.loading} error={q.error} hasData={!!r} onRetry={q.retry}>
          {r && <div className="stack" style={{ marginTop: 14 }}>
            <div className="var-tiles">
              <div className="var-tile"><span className="muted small">Employees</span><b>{r.employees}</b></div>
              <div className="var-tile"><span className="muted small">Final reviews</span><b>{r.by_status.FINAL}</b></div>
              <div className="var-tile"><span className="muted small">Average final rating</span><b>{r.average_final_rating ?? '—'}</b></div>
              <div className="var-tile"><span className="muted small">Average suggested score</span><b>{r.average_suggested_score ?? '—'}</b></div>
            </div>
            <div className="perf-grid">
              <Card><h3>Final ratings</h3><div className="dist">{['5', '4', '3', '2', '1'].map((k) => <div className="dist-row" key={k}><span>{k} star{k === '1' ? '' : 's'}</span><div className="dist-bar"><i style={{ width: `${(r.final_rating_distribution[k] / max) * 100}%` }} /></div><b>{r.final_rating_distribution[k]}</b></div>)}</div></Card>
              <Card><h3>Where reviews are</h3><div className="dist">{(Object.keys(REVIEW_STATUS) as ReviewStatus[]).map((k) => <div className="dist-row" key={k} style={{ gridTemplateColumns: '130px 1fr 36px' }}><span>{REVIEW_STATUS[k]}</span><div className="dist-bar"><i style={{ width: `${(r.by_status[k] / Math.max(1, r.employees)) * 100}%` }} /></div><b>{r.by_status[k]}</b></div>)}</div></Card>
            </div>
            {r.by_department.length > 0 && <Card><h3>By department</h3><div className="table-wrap"><table className="table small"><thead><tr><th>Department</th><th>Final reviews</th><th>Average rating</th></tr></thead><tbody>{r.by_department.map((d) => <tr key={d.department}><td>{d.department}</td><td>{d.reviews}</td><td>{d.average_final_rating}</td></tr>)}</tbody></table></div></Card>}
            <Card flush><div className="table-wrap"><table className="table small"><thead><tr><th>Employee</th><th>Step</th><th>Manager</th><th>Final</th><th>Suggested</th></tr></thead>
              <tbody>{r.rows.map((x) => <tr key={x.id} className="row-click" onClick={() => nav(`/performance/reviews/${encodeId(x.id)}`)} style={{ cursor: 'pointer' }}>
                <td><b>{x.employee.name}</b><div className="muted small">{x.employee.department ?? ''}</div></td><td><StatusBadge status={x.status === 'FINAL' ? 'APPROVED' : 'PENDING'} label={REVIEW_STATUS[x.status]} /></td>
                <td>{x.manager_rating ? <Stars value={x.manager_rating} /> : '—'}</td><td>{x.final_rating ? <Stars value={x.final_rating} /> : '—'}</td><td>{x.suggested_score ?? '—'}</td></tr>)}</tbody></table></div></Card>
          </div>}
        </Async>
      )}
    </div>
  );
}
