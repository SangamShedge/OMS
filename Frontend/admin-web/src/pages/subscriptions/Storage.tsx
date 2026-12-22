import { useState } from 'react';
import { HardDrive } from 'lucide-react';
import { PageHeader, Card, Banner } from '../../components/Page';
import { Async } from '../../components/EmptyState';
import { ToneBadge } from '../../components/Badge';
import { useApi } from '../../core/useApi';
import { fmtDate } from '../../core/format';
import * as svc from '../../services/subscriptions';

export default function Storage() {
  const [cat, setCat] = useState('');
  const summary = useApi(() => svc.storageSummary(), []);
  const breakdown = useApi(() => svc.storageBreakdown(), []);
  const largest = useApi(() => svc.storageLargestFiles(cat || undefined), [cat]);
  const history = useApi(() => svc.storageHistory(), []);
  const s = summary.data;
  const pct = Math.min(100, Math.max(0, Number(s?.percent ?? 0)));

  return (
    <div className="page stack">
      <PageHeader title="Storage" subtitle="File storage used by your company, breakdown by type, and largest files." />
      <Async loading={summary.loading} error={summary.error} hasData={!!s} onRetry={summary.retry}>
        {s && (
          <>
            {s.level === 'WARNING' && <Banner kind="warn">Storage is nearing its limit.</Banner>}
            {s.level === 'FULL' && <Banner kind="error">Storage quota is full. Remove unused files or request an upgrade.</Banner>}
            <Card>
              <div className="row-between" style={{ marginBottom: 8 }}>
                <h3 style={{ display: 'flex', alignItems: 'center', gap: 8, margin: 0 }}><HardDrive size={18} /> Usage</h3>
                <ToneBadge tone={s.level === 'FULL' ? 'bad' : s.level === 'WARNING' ? 'pending' : 'good'}>{s.level || 'OK'}</ToneBadge>
              </div>
              <div className="small muted" style={{ marginBottom: 8 }}>{s.used_display || '—'}{s.quota_display ? ` of ${s.quota_display}` : ''}{s.percent != null ? ` (${pct.toFixed(0)}%)` : ''}</div>
              <div style={{ height: 10, borderRadius: 999, background: 'var(--line, #e5e7eb)', overflow: 'hidden' }}>
                <div style={{ width: `${pct}%`, height: '100%', background: s.level === 'FULL' ? 'var(--bad, #dc2626)' : s.level === 'WARNING' ? 'var(--warn, #d97706)' : 'var(--accent, #2563eb)' }} />
              </div>
            </Card>
          </>
        )}
      </Async>

      {(breakdown.data?.length ?? 0) > 0 && (
        <Card>
          <h3>Breakdown by type</h3>
          <div className="table-wrap"><table className="table">
            <thead><tr><th>Category</th><th>Files</th><th>Size</th><th /></tr></thead>
            <tbody>{breakdown.data!.map((b) => (
              <tr key={b.category}>
                <td><b>{b.label || b.category}</b></td>
                <td>{b.files}</td>
                <td>{b.size || `${b.bytes} B`}</td>
                <td><button className="btn btn-sm" onClick={() => setCat(cat === b.category ? '' : b.category)}>{cat === b.category ? 'Show all' : 'Filter files'}</button></td>
              </tr>
            ))}</tbody>
          </table></div>
        </Card>
      )}

      {(largest.data?.length ?? 0) > 0 && (
        <Card>
          <h3>Largest files {cat && <span className="small muted">({cat})</span>}</h3>
          <div className="table-wrap"><table className="table">
            <thead><tr><th>File</th><th>Category</th><th>Size</th><th>Uploaded</th></tr></thead>
            <tbody>{largest.data!.map((f, i) => (
              <tr key={f.id ?? i}>
                <td>{f.name || f.filename || '—'}</td>
                <td className="small muted">{f.category || '—'}</td>
                <td>{f.size || (f.bytes != null ? `${f.bytes} B` : '—')}</td>
                <td className="small muted">{fmtDate(f.uploaded_at)}</td>
              </tr>
            ))}</tbody>
          </table></div>
        </Card>
      )}

      {(history.data?.length ?? 0) > 0 && (
        <Card>
          <h3>Monthly history</h3>
          <div className="table-wrap"><table className="table">
            <thead><tr><th>Month</th><th>Files</th><th>Size</th></tr></thead>
            <tbody>{history.data!.map((h, i) => (
              <tr key={h.month || h.date || i}>
                <td>{h.month || fmtDate(h.date)}</td>
                <td>{h.files ?? '—'}</td>
                <td>{h.size || (h.bytes != null ? `${h.bytes} B` : '—')}</td>
              </tr>
            ))}</tbody>
          </table></div>
        </Card>
      )}
    </div>
  );
}
