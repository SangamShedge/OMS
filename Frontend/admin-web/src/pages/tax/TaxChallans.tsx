import { useState } from 'react';
import { Download, Mail, Plus, Trash2 } from 'lucide-react';
import { PageHeader, Card, Banner } from '../../components/Page';
import { Async } from '../../components/EmptyState';
import { ToneBadge } from '../../components/Badge';
import { Tabs } from '../../components/Tabs';
import { Modal } from '../../components/Modal';
import { DateField, SelectField, TextField, Toggle } from '../../components/Field';
import { useToast } from '../../components/Toast';
import { useApi } from '../../core/useApi';
import { post, postBlob } from '../../core/http';
import { downloadBlob } from '../../core/xlsx';
import { fmtDate, fmtInr } from '../../core/format';
import { EP } from '../../config/api';

type AnyObj = Record<string, any>;

const QUARTERS = [
  { value: '1', label: 'Q1 (Apr–Jun)' },
  { value: '2', label: 'Q2 (Jul–Sep)' },
  { value: '3', label: 'Q3 (Oct–Dec)' },
  { value: '4', label: 'Q4 (Jan–Mar)' },
];

function currentFy(): string {
  const now = new Date();
  const y = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;
  return `${y}-${String((y + 1) % 100).padStart(2, '0')}`;
}

export default function TaxChallans() {
  const [tab, setTab] = useState('challans');
  const [taxYear, setTaxYear] = useState(currentFy());
  return (
    <div className="page stack">
      <PageHeader title="TDS challans & returns" subtitle="Record TDS deposits, prepare quarterly returns (Form 138 / 24Q), and send tax statements." />
      <Card>
        <div style={{ maxWidth: 200 }}>
          <TextField label="Financial year" value={taxYear} onChange={setTaxYear} placeholder="2026-27" />
        </div>
      </Card>
      <Tabs tabs={[
        { id: 'challans', label: 'Challans' },
        { id: 'return', label: 'Quarterly return' },
        { id: 'statements', label: 'Bulk statements' },
      ]} active={tab} onChange={setTab} />
      {tab === 'challans' && <ChallansTab taxYear={taxYear} />}
      {tab === 'return' && <ReturnTab taxYear={taxYear} />}
      {tab === 'statements' && <StatementsTab taxYear={taxYear} />}
    </div>
  );
}

function ChallansTab({ taxYear }: { taxYear: string }) {
  const toast = useToast();
  const [quarter, setQuarter] = useState('');
  const list = useApi(() => post<AnyObj[]>(EP.taxChallansList, { tax_year: taxYear, ...(quarter ? { quarter: Number(quarter) } : {}) }), [taxYear, quarter]);
  const [open, setOpen] = useState(false);
  const [f, setF] = useState<AnyObj>({ month: '', bsr_code: '', deposit_date: '', challan_serial: '', tax_amount: '', surcharge: '0', cess: '0', interest: '0', fee: '0', other: '0', minor_head: '200', is_book_entry: false, note: '' });
  const [busy, setBusy] = useState(false);

  const rows = Array.isArray(list.data) ? list.data : [];
  const set = (k: string) => (v: string | boolean) => setF((p) => ({ ...p, [k]: v }));

  async function save() {
    setBusy(true);
    const r = await post(EP.taxChallansSave, {
      ...f,
      ...(f.challan_id ? { challan_id: f.challan_id } : {}),
      tax_amount: Number(f.tax_amount) || 0,
      surcharge: Number(f.surcharge) || 0,
      cess: Number(f.cess) || 0,
      interest: Number(f.interest) || 0,
      fee: Number(f.fee) || 0,
      other: Number(f.other) || 0,
    });
    setBusy(false); toast.result(r);
    if (r.ok) { setOpen(false); list.reload(); }
  }

  async function del(id: number) {
    setBusy(true);
    const r = await post(EP.taxChallansDelete, { challan_id: id });
    setBusy(false); toast.result(r);
    if (r.ok) list.reload();
  }

  return (
    <Card>
      <div className="row-between" style={{ marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
        <div style={{ width: 180 }}>
          <SelectField label="" value={quarter} onChange={setQuarter} options={QUARTERS} placeholder="All quarters" />
        </div>
        <button className="btn btn-primary" onClick={() => { setF({ month: '', bsr_code: '', deposit_date: '', challan_serial: '', tax_amount: '', surcharge: '0', cess: '0', interest: '0', fee: '0', other: '0', minor_head: '200', is_book_entry: false, note: '' }); setOpen(true); }}>
          <Plus size={16} /> Add challan
        </button>
      </div>
      <Async loading={list.loading} error={list.error} hasData={!!list.data} onRetry={list.retry}>
        {rows.length === 0 ? <div className="muted small">No challans recorded for {taxYear}.</div> : (
          <div className="table-wrap"><table className="table">
            <thead><tr><th>Month</th><th>BSR Code</th><th>Serial</th><th>Deposit Date</th><th>Tax</th><th>Note</th><th /></tr></thead>
            <tbody>{rows.map((c) => (
              <tr key={c.id}>
                <td><b>{c.month}</b></td>
                <td>{c.bsr_code}</td>
                <td>{c.challan_serial}</td>
                <td className="small muted">{fmtDate(c.deposit_date)}</td>
                <td><b>{fmtInr(c.tax_amount)}</b></td>
                <td className="small muted">{c.note || '—'}</td>
                <td><button className="icon-btn" disabled={busy} onClick={() => void del(c.id)} aria-label="Delete"><Trash2 size={15} /></button></td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </Async>
      <Modal guard open={open} title="Add TDS challan" onClose={() => setOpen(false)} width={560}
        footer={<><button className="btn" onClick={() => setOpen(false)}>Cancel</button><button className="btn btn-primary" disabled={busy || !f.month || !f.bsr_code || !f.deposit_date || !f.challan_serial || !f.tax_amount} onClick={() => void save()}>{busy ? 'Saving…' : 'Save challan'}</button></>}>
        <div className="form-2">
          <TextField label="Month (YYYY-MM)" value={f.month} onChange={set('month')} placeholder="2026-04" required />
          <TextField label="BSR code" value={f.bsr_code} onChange={set('bsr_code')} required />
          <DateField label="Deposit date" value={f.deposit_date} onChange={set('deposit_date')} required />
          <TextField label="Challan serial" value={f.challan_serial} onChange={set('challan_serial')} required />
          <TextField label="Tax amount" kind="decimal" value={f.tax_amount} onChange={set('tax_amount')} required />
          <TextField label="Surcharge" kind="decimal" value={f.surcharge} onChange={set('surcharge')} />
          <TextField label="Cess" kind="decimal" value={f.cess} onChange={set('cess')} />
          <TextField label="Interest" kind="decimal" value={f.interest} onChange={set('interest')} />
          <TextField label="Fee (234E)" kind="decimal" value={f.fee} onChange={set('fee')} />
          <TextField label="Other" kind="decimal" value={f.other} onChange={set('other')} />
          <TextField label="Minor head" value={f.minor_head} onChange={set('minor_head')} />
          <TextField label="Note" value={f.note} onChange={set('note')} />
        </div>
        <div style={{ marginTop: 10 }}><Toggle label="Book entry" checked={Boolean(f.is_book_entry)} onChange={set('is_book_entry')} /></div>
      </Modal>
    </Card>
  );
}

function ReturnTab({ taxYear }: { taxYear: string }) {
  const toast = useToast();
  const [quarter, setQuarter] = useState('1');
  const [busy, setBusy] = useState(false);
  const d = useApi(() => post<AnyObj>(EP.taxReturn, { tax_year: taxYear, quarter: Number(quarter), format: 'json' }), [taxYear, quarter]);
  const r = d.data;
  const warnings = Array.isArray(r?.warnings) ? r!.warnings : [];

  async function downloadXlsx() {
    setBusy(true);
    const res = await postBlob(EP.taxReturn, { tax_year: taxYear, quarter: Number(quarter), format: 'xlsx' }, `tds_return_${taxYear}_Q${quarter}.xlsx`);
    setBusy(false);
    if (!res.ok || !res.data) { toast.err(res.message || 'Download failed.'); return; }
    downloadBlob(res.data.blob, res.data.filename);
  }

  return (
    <Card>
      <div className="row-between" style={{ marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
        <div style={{ width: 200 }}>
          <SelectField label="" allowEmpty={false} value={quarter} onChange={setQuarter} options={QUARTERS} />
        </div>
        <button className="btn btn-primary" disabled={busy} onClick={() => void downloadXlsx()}><Download size={16} /> Download Excel</button>
      </div>
      <Async loading={d.loading} error={d.error} hasData={!!r} onRetry={d.retry}>
        {r && (
          <div className="stack">
            <div className="row-between" style={{ flexWrap: 'wrap', gap: 8 }}>
              <div className="row" style={{ gap: 8, alignItems: 'center' }}>
                <h3 style={{ margin: 0 }}>{r.form || 'Quarterly return'}</h3>
                <ToneBadge tone={r.ready_to_file ? 'good' : 'pending'}>{r.ready_to_file ? 'Ready to file' : 'Needs attention'}</ToneBadge>
              </div>
              {r.due_date && <span className="small muted">Due {fmtDate(r.due_date)}</span>}
            </div>
            {warnings.map((w: AnyObj, i: number) => (
              <Banner key={i} kind={w.level === 'error' ? 'error' : w.level === 'warning' ? 'warn' : 'info'}>{w.message || String(w)}</Banner>
            ))}
          </div>
        )}
      </Async>
    </Card>
  );
}

function StatementsTab({ taxYear }: { taxYear: string }) {
  const toast = useToast();
  const [message, setMessage] = useState('');
  const [result, setResult] = useState<AnyObj | null>(null);
  const [busy, setBusy] = useState(false);

  async function downloadAll() {
    setBusy(true);
    const r = await postBlob(EP.taxStatementsBulk, { tax_year: taxYear }, `tax_statements_${taxYear}.zip`);
    setBusy(false);
    if (!r.ok || !r.data) { toast.err(r.message || 'Download failed.'); return; }
    downloadBlob(r.data.blob, r.data.filename);
  }

  async function emailAll() {
    setBusy(true);
    const r = await post<AnyObj>(EP.taxStatementsEmail, { tax_year: taxYear, ...(message.trim() ? { message: message.trim() } : {}) });
    setBusy(false); toast.result(r);
    if (r.ok && r.data) setResult(r.data);
  }

  return (
    <Card>
      <h3>Yearly tax statements ({taxYear})</h3>
      <div className="stack">
        <TextField label="Optional email message" multiline rows={3} value={message} onChange={setMessage} placeholder="Please find your yearly salary tax statement attached." />
        <div className="row-actions">
          <button className="btn" disabled={busy} onClick={() => void downloadAll()}><Download size={16} /> Download all (ZIP)</button>
          <button className="btn btn-primary" disabled={busy} onClick={() => void emailAll()}><Mail size={16} /> Email to employees</button>
        </div>
        {result && (
          <Banner kind="info">
            Sent: <b>{result.counts?.sent ?? 0}</b> · Skipped (no email): <b>{result.skipped?.length ?? result.counts?.skipped ?? 0}</b> · Failed: <b>{result.failed?.length ?? result.counts?.failed ?? 0}</b>
          </Banner>
        )}
      </div>
    </Card>
  );
}
