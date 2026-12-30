import { useState } from 'react';
import { HardDrive, Trash2 } from 'lucide-react';
import { PageHeader, Card, Banner } from '../../components/Page';
import { Async } from '../../components/EmptyState';
import { ToneBadge } from '../../components/Badge';
import { Modal } from '../../components/Modal';
import { TextField } from '../../components/Field';
import { useToast } from '../../components/Toast';
import { useApi } from '../../core/useApi';
import { post } from '../../core/http';
import { fmtDate } from '../../core/format';
import { EP } from '../../config/api';
import * as svc from '../../services/subscriptions';

export default function Storage() {
  const toast = useToast();
  const [cat, setCat] = useState('');
  const [cleanOpen, setCleanOpen] = useState(false);
  const [cleanTypes, setCleanTypes] = useState<{ code: string; label: string }[]>([]);
  const [picked, setPicked] = useState<string[]>([]);
  const [days, setDays] = useState('30');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const summary = useApi(() => svc.storageSummary(), []);
  const breakdown = useApi(() => svc.storageBreakdown(), []);
  const largest = useApi(() => svc.storageLargestFiles(cat || undefined), [cat]);
  const history = useApi(() => svc.storageHistory(), []);
  const s = summary.data;
  const pct = Math.min(100, Math.max(0, Number(s?.percent ?? s?.used_percent ?? 0)));

  async function openCleanup() {
    setCleanOpen(true);
    const r = await post<{ types?: { code?: string; category?: string; label?: string }[] }>(EP.storageReqCleanup, {});
    if (r.ok && r.data?.types) {
      setCleanTypes(r.data.types.map((t) => ({ code: String(t.code ?? t.category ?? ''), label: String(t.label ?? t.code ?? t.category ?? '') })));
    }
  }

  async function submitCleanup() {
    if (!picked.length) return;
    setBusy(true);
    const r = await post(EP.storageReqCleanup, { types: picked, older_than_days: Math.max(7, Number(days) || 30), ...(note.trim() ? { note: note.trim() } : {}) });
    setBusy(false); toast.result(r);
    if (r.ok) { setCleanOpen(false); setPicked([]); setNote(''); }
  }

  return (
    <div className="page stack">
      <PageHeader
        title="Storage"
        subtitle="File storage used by your company, breakdown by type, and largest files."
        actions={<button className="btn" onClick={() => void openCleanup()}><Trash2 size={16} /> Request clean-up</button>}
      />
      <Async loading={summary.loading} error={summary.error} hasData={!!s} onRetry={summary.retry}>
        {s && (
          <>
            {s.level === 'WARNING' && <Banner kind="warn">Storage is nearing its limit.</Banner>}
            {s.level === 'FULL' && <Banner kind="error">Storage quota is full. Request a clean-up or upgrade your plan.</Banner>}
            <Card>
              <div className="row-between" style={{ marginBottom: 8 }}>
                <h3 style={{ display: 'flex', alignItems: 'center', gap: 8, margin: 0 }}><HardDrive size={18} /> Usage</h3>
                <ToneBadge tone={s.level === 'FULL' ? 'bad' : s.level === 'WARNING' ? 'pending' : 'good'}>{s.level || 'OK'}</ToneBadge>
              </div>
              <div className="small muted" style={{ marginBottom: 8 }}>
                {s.used_display || (s.mb != null ? `${s.mb} MB` : '—')}
                {s.quota_display ? ` of ${s.quota_display}` : s.quota_mb != null ? ` of ${s.quota_mb} MB` : ''}
                {pct > 0 ? ` (${pct.toFixed(0)}%)` : ''}
              </div>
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
                <td>{b.size || (b.mb != null ? `${b.mb} MB` : `${b.bytes} B`)}</td>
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
              <tr key={f.key || f.id || i}>
                <td>{f.name || f.filename || '—'}</td>
                <td className="small muted">{f.label || f.category || '—'}</td>
                <td>{f.size || (f.mb != null ? `${f.mb} MB` : f.bytes != null ? `${f.bytes} B` : '—')}</td>
                <td className="small muted">{fmtDate(f.last_modified || f.uploaded_at)}</td>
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
                <td>{h.size || (h.mb != null ? `${h.mb} MB` : h.bytes != null ? `${h.bytes} B` : '—')}</td>
              </tr>
            ))}</tbody>
          </table></div>
        </Card>
      )}

      <Modal guard open={cleanOpen} title="Request storage clean-up" onClose={() => setCleanOpen(false)} width={520}
        footer={<><button className="btn" onClick={() => setCleanOpen(false)}>Cancel</button><button className="btn btn-primary" disabled={busy || !picked.length} onClick={() => void submitCleanup()}>{busy ? 'Sending…' : 'Send request'}</button></>}>
        <div className="stack-sm">
          <Banner kind="info">Creates a support ticket asking the platform team to remove older files you select.</Banner>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {cleanTypes.map((t) => {
              const on = picked.includes(t.code);
              return (
                <button key={t.code} type="button" className={`btn btn-sm ${on ? 'btn-primary' : ''}`}
                  onClick={() => setPicked((l) => (l.includes(t.code) ? l.filter((x) => x !== t.code) : [...l, t.code]))}>
                  {t.label}
                </button>
              );
            })}
          </div>
          <TextField label="Older than (days, min 7)" kind="digits" value={days} onChange={setDays} />
          <TextField label="Note (optional)" multiline rows={2} value={note} onChange={setNote} />
        </div>
      </Modal>
    </div>
  );
}
