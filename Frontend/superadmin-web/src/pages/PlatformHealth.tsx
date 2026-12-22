import { useState } from 'react';
import { Activity, RefreshCw } from 'lucide-react';
import { useLoad } from '../core/useLoad';
import { Badge, Card, Loading, PageHead } from '../components/ui';
import * as api from '../services/api';

type AnyObj = Record<string, any>;

const tone = (s?: string) => {
  const v = String(s || '').toLowerCase();
  if (v === 'ok' || v === 'healthy' || v === 'pass') return 'green';
  if (v === 'warning' || v === 'warn' || v === 'degraded') return 'amber';
  if (v === 'error' || v === 'fail' || v === 'unhealthy' || v === 'down') return 'red';
  return 'grey';
};

export default function PlatformHealth() {
  const [quick, setQuick] = useState(false);
  const h = useLoad(() => api.suHealth(quick ? ['storage'] : []), [quick]);
  const d = (h.data ?? {}) as AnyObj;
  const checks = Array.isArray(d.checks)
    ? d.checks
    : d.checks && typeof d.checks === 'object'
      ? Object.entries(d.checks).map(([k, v]) => ({ name: k, ...(v as AnyObj) }))
      : [];
  const versions = d.versions && typeof d.versions === 'object' ? Object.entries(d.versions) : [];

  return (
    <>
      <PageHead
        icon={<Activity />}
        title="Platform Health"
        sub="Live checks across database, cache, storage, email, and background services."
        actions={
          <div className="row wrap">
            <button className={`chip ${quick ? 'on' : ''}`} onClick={() => setQuick((q) => !q)}>Quick (skip storage)</button>
            <button className="btn primary" disabled={h.loading} onClick={() => h.reload()}><RefreshCw />Check Again</button>
          </div>
        }
      />
      {h.loading && !h.data ? <Loading /> : h.error ? <div className="alert bad">{h.error}</div> : (
        <div className="stack" style={{ gap: 16 }}>
          <Card title="Overall Status" icon={<Activity />} actions={<Badge tone={tone(d.status || d.overall)}>{String(d.status || d.overall || 'Unknown').toUpperCase()}</Badge>}>
            {versions.length > 0 && (
              <dl className="dl">
                {versions.map(([k, v]) => <div key={k}><dt>{k}</dt><dd className="mono">{String(v)}</dd></div>)}
              </dl>
            )}
          </Card>
          <Card title="Checks" body={false}>
            <div className="table-wrap"><table className="table">
              <thead><tr><th>Check</th><th>Status</th><th>Detail</th><th>Time</th></tr></thead>
              <tbody>{checks.map((c: AnyObj, i: number) => (
                <tr key={c.key || c.name || i}>
                  <td><b>{c.label || c.name || c.key}</b></td>
                  <td><Badge tone={tone(c.status)}>{String(c.status || 'unknown').toUpperCase()}</Badge></td>
                  <td className="cell-sub">{c.detail || c.message || '–'}</td>
                  <td className="nowrap mono cell-sub">{c.ms != null ? `${c.ms} ms` : '–'}</td>
                </tr>
              ))}</tbody>
            </table></div>
          </Card>
        </div>
      )}
    </>
  );
}
