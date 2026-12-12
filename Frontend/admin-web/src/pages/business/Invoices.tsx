import { useMemo, useState } from 'react';
import { FileDown, Mail } from 'lucide-react';
import { PageHeader, Card, Banner } from '../../components/Page';
import { Async } from '../../components/EmptyState';
import { FilterBar, SearchBox } from '../../components/FilterBar';
import { StatusBadge } from '../../components/Badge';
import { Modal } from '../../components/Modal';
import { Toggle } from '../../components/Field';
import { useToast } from '../../components/Toast';
import { useApi } from '../../core/useApi';
import { explain } from '../../core/helpers';
import { fmtInr, num } from '../../core/format';
import type { ProjectPayment } from '../../models/business';
import * as svc from '../../services/business';
import { downloadInvoice } from './PaymentsView';
import { pretty } from './labels';

/**
 * Invoices and payment reminders. Each row is a project with money still to receive.
 * Tick projects and send one reminder email to their clients; or download one project's invoice (PDF).
 */
export default function Invoices() {
  const toast = useToast();
  const projects = useApi(() => svc.projectList({}), []);
  const pays = useApi(() => svc.ppList({}), []);
  const [search, setSearch] = useState('');
  const [sel, setSel] = useState<number[]>([]); const [dlg, setDlg] = useState(false); const [hist, setHist] = useState(true); const [busy, setBusy] = useState(false);
  const [onlyDue, setOnlyDue] = useState(true); const [err, setErr] = useState('');

  const rows = useMemo(() => {
    const by = new Map<number, { id: number; name: string; client: string; total: number; got: number; left: number; late: boolean; status: string }>();
    (projects.data ?? []).filter((p) => p.is_active).forEach((p) => by.set(p.id, { id: p.id, name: p.project_name, client: p.client_name, total: num(p.total_cost), got: 0, left: 0, late: false, status: p.status }));
    (pays.data ?? []).filter((x: ProjectPayment) => x.is_active && x.status !== 'CANCELLED').forEach((x) => {
      const r = by.get(x.project); if (!r) return;
      r.got += num(x.paid_amount); r.left += num(x.outstanding_amount); if (x.status === 'OVERDUE') r.late = true;
    });
    const q = search.toLowerCase();
    return [...by.values()].filter((r) => (!onlyDue || r.left > 0) && (!q || r.name.toLowerCase().includes(q) || r.client.toLowerCase().includes(q)));
  }, [projects.data, pays.data, search, onlyDue]);

  const toggle = (id: number) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const all = rows.length > 0 && rows.every((r) => sel.includes(r.id));

  async function send() {
    setBusy(true); const r = await svc.ppReminder(sel, hist); setBusy(false);
    if (!r.ok) { setErr(explain(r)); toast.err(explain(r)); return; }
    toast.result(r); setDlg(false); setSel([]);
  }
  return (
    <div className="page">
      <PageHeader title="Invoices and reminders" subtitle="Tick the projects whose clients should get a payment reminder email."
        actions={<button className="btn btn-primary" disabled={!sel.length} onClick={() => { setErr(''); setDlg(true); }}><Mail size={16} /> Send reminder{sel.length ? ` (${sel.length})` : ''}</button>} />
      <Card flush>
        <FilterBar><SearchBox onSearch={setSearch} placeholder="Search project or client" /><Toggle label="Only projects with money due" checked={onlyDue} onChange={setOnlyDue} /></FilterBar>
        <Async loading={projects.loading || pays.loading} error={projects.error || pays.error} hasData={!!projects.data} onRetry={() => { projects.retry(); pays.retry(); }}>
          {rows.length === 0 ? <div className="muted" style={{ padding: 24 }}>No projects to show.</div> : (
            <div className="table-wrap"><table className="table">
              <thead><tr><th style={{ width: 36 }}><input type="checkbox" aria-label="Select all" checked={all} onChange={() => setSel(all ? [] : rows.map((r) => r.id))} /></th><th>Project</th><th>Value</th><th>Received</th><th>Outstanding</th><th>Status</th><th /></tr></thead>
              <tbody>{rows.map((r) => (
                <tr key={r.id}><td><input type="checkbox" aria-label={`Select ${r.name}`} checked={sel.includes(r.id)} onChange={() => toggle(r.id)} /></td>
                  <td><b>{r.name}</b><div className="small muted">{r.client}</div></td><td>{fmtInr(r.total)}</td><td>{fmtInr(r.got)}</td>
                  <td className={r.late ? 'text-bad' : ''}>{fmtInr(r.left)}{r.late && <div className="small">Overdue</div>}</td>
                  <td><StatusBadge status={r.status.toUpperCase()} label={pretty(r.status)} /></td>
                  <td><button className="btn btn-sm" onClick={() => downloadInvoice(r.id, toast)}><FileDown size={14} /> Invoice PDF</button></td></tr>))}</tbody></table></div>)}
        </Async>
      </Card>
      <Modal open={dlg} title="Send payment reminder" onClose={() => setDlg(false)} width={480}
        footer={<><button className="btn" onClick={() => setDlg(false)}>Cancel</button><button className="btn btn-primary" disabled={busy} onClick={send}>{busy ? 'Sending…' : 'Send email'}</button></>}>
        <div className="stack-sm">
          <p>An email goes to the client of each of the {sel.length} selected project{sel.length > 1 ? 's' : ''}. A client without an email address is skipped; the result tells you which.</p>
          <Toggle label="Include the list of payments received so far" checked={hist} onChange={setHist} />
          <Banner kind="warn">Emails cannot be taken back once sent.</Banner>
          {err && <div className="err">{err}</div>}
        </div>
      </Modal>
    </div>
  );
}
