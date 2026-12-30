import { useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { Check, Download, ExternalLink, Repeat, X } from 'lucide-react';
import { StatusBadge, ToneBadge } from '../../components/Badge';
import { DataTable } from '../../components/DataTable';
import { Async } from '../../components/EmptyState';
import { SelectField, TextField } from '../../components/Field';
import { FilterSelect } from '../../components/FilterBar';
import { InfoTip } from '../../components/InfoTip';
import { Modal } from '../../components/Modal';
import { BackLink, Banner, Card, KeyValues, PageHeader } from '../../components/Page';
import { Tabs } from '../../components/Tabs';
import { useToast } from '../../components/Toast';
import { useAuth } from '../../core/auth';
import { fmtDate, fmtDateTime, fmtInr } from '../../core/format';
import { explain, fieldErrors } from '../../core/helpers';
import { decodeId } from '../../core/idcode';
import { useApi } from '../../core/useApi';
import { downloadBlob } from '../../core/xlsx';
import type { Declaration, DeclarationItem, ProofStatus, Regime, TaxWindow, Worksheet } from '../../models/tax';
import * as svc from '../../services/tax';
import { regimeLabel } from '../../services/tax';
import { imageLinkClick } from '../../components/ImageViewer';

const PROOF: Record<ProofStatus, { status: string; label: string }> = {
  NOT_SUBMITTED: { status: 'DRAFT', label: 'No proof yet' }, PENDING: { status: 'PENDING', label: 'Waiting for review' },
  APPROVED: { status: 'APPROVED', label: 'Approved' }, REJECTED: { status: 'REJECTED', label: 'Rejected' },
};
const win = (w: TaxWindow | undefined) => !w ? '—' : `${w.start ? fmtDate(w.start) : 'Any time'} – ${w.end ? fmtDate(w.end) : 'no end'} (${w.state === 'OPEN' ? 'open' : w.state === 'CLOSED' ? 'closed' : 'not open yet'})`;

/** One employee's income tax for a year (batch 30): declaration and proofs, regime, worksheet, statement. */
export default function EmployeeTax() {
  const { id } = useParams();
  const employeeId = decodeId(id) ?? 0;
  const [params, setParams] = useSearchParams();
  const year = Number(params.get('year') || svc.currentTaxYear());
  const { can, profile } = useAuth();
  const toast = useToast();
  const manage = can('tax.manage');
  const reviewer = can('tax.review_proofs');
  const [tab, setTab] = useState('decl');
  const [regimeOpen, setRegimeOpen] = useState(false);
  const [review, setReview] = useState<{ item: DeclarationItem; approve: boolean } | null>(null);
  const d = useApi(() => svc.declarationDetail(employeeId, year), [employeeId, year]);
  const ws = useApi(() => (manage ? svc.worksheet(employeeId, year) : Promise.resolve({ ok: true, status: 200, message: '', data: null, errors: {}, raw: {} } as never)), [employeeId, year, manage]);
  const decl = d.data;
  const own = profile?.employee?.id === employeeId;

  async function pdf() {
    const r = await svc.statement(employeeId, year);
    if (!r.ok || !r.data) { toast.err(explain(r)); return; }
    downloadBlob(r.data.blob, r.data.filename);
  }

  return <div className="page stack">
    <BackLink to="/tax">Income tax declarations</BackLink>
    <PageHeader title={decl ? `${decl.employee.name} · income tax` : 'Income tax'}
      subtitle={decl ? `${decl.employee.employee_code} · PAN ${decl.employee.pan ?? 'not added'} · tax year ${decl.tax_year}` : undefined}
      actions={<div className="row-actions">
        <FilterSelect value={String(year)} onChange={(v) => setParams({ year: v })} options={svc.taxYearOptions()} placeholder="Tax year" />
        {manage && <button className="btn" onClick={() => setRegimeOpen(true)} disabled={!decl}><Repeat size={16} /> Change regime</button>}
        {manage && <button className="btn" onClick={() => void pdf()}><Download size={16} /> Tax statement (PDF)</button>}
      </div>} />
    <Async loading={d.loading} error={d.error} hasData={!!decl} onRetry={d.retry}>
      {decl && <>
        {!decl.employee.pan && <Banner kind="warn">This employee has no PAN. Without a PAN, TDS may have to be deducted at a higher rate.</Banner>}
        <Tabs active={tab} onChange={setTab} tabs={[{ id: 'decl', label: 'Declaration and proofs', dot: decl.proof_counts.PENDING > 0 }, ...(manage ? [{ id: 'ws', label: 'Tax worksheet' }] : [])]} />
        {tab === 'decl' && <>
          <Card><KeyValues rows={[
            ['Regime', <span key="r">{regimeLabel(decl.regime)} {decl.regime_locked && <ToneBadge tone="info">Locked</ToneBadge>}</span>],
            ['Declaration', decl.status === 'SUBMITTED' ? `Submitted ${fmtDateTime(decl.submitted_at)}` : 'Draft, not submitted yet'],
            ['TDS on salary', decl.tds_mode === 'AUTO' ? 'Automatic' : 'Manual (typed on each payslip)'],
            ['Regime window', win(decl.windows.regime)], ['Declaration window', win(decl.windows.declaration)], ['Proof window', win(decl.windows.proof)],
            ['Rent', decl.landlord_name ? `${decl.landlord_name}${decl.landlord_pan ? ` (PAN ${decl.landlord_pan})` : ''}${decl.metro_city ? ' · metro city' : ''}` : '—'],
            ['Previous employer', decl.prev_employer_name ? `${decl.prev_employer_name}: salary ${fmtInr(decl.prev_taxable_salary)}, TDS ${fmtInr(decl.prev_tds)}` : (Number(decl.prev_taxable_salary) ? `Salary ${fmtInr(decl.prev_taxable_salary)}, TDS ${fmtInr(decl.prev_tds)}` : '—')],
          ]} /></Card>
          <Card flush>
            <DataTable rows={decl.items} rowKey={(r) => r.id} pageSize={100} emptyTitle="Nothing declared yet" emptyHint="The employee adds investments and claims from the employee app."
              columns={[
                { header: 'Section', render: (r) => <div><b>{r.section_label.split(':')[0]}</b><div className="small muted">{r.description || r.section_label.split(':').slice(1).join(':').trim()}</div></div> },
                { header: 'Declared', render: (r) => fmtInr(r.declared_amount) },
                { header: 'Proof amount', hideOnMobile: true, render: (r) => fmtInr(r.proof_amount) },
                { header: 'Approved', render: (r) => fmtInr(r.approved_amount) },
                { header: 'Proof', render: (r) => <div><StatusBadge status={PROOF[r.proof_status].status} label={PROOF[r.proof_status].label} />{r.review_note && <div className="small muted">“{r.review_note}”</div>}{r.reviewed_by_name && <div className="small muted">by {r.reviewed_by_name}</div>}</div> },
              ]}
              actions={[
                { label: 'Open proof', icon: <ExternalLink size={16} />, inline: true, hidden: (r) => !r.proof_url, onClick: (r) => window.open(r.proof_url!, '_blank', 'noopener') },
                { label: 'Approve proof', icon: <Check size={16} />, hidden: (r) => !reviewer || own || r.proof_status !== 'PENDING', onClick: (item) => setReview({ item, approve: true }) },
                { label: 'Reject proof', icon: <X size={16} />, danger: true, hidden: (r) => !reviewer || own || r.proof_status !== 'PENDING', onClick: (item) => setReview({ item, approve: false }) },
              ]} />
          </Card>
          {own && <div className="small muted">You can’t review your own proofs.</div>}
        </>}
        {tab === 'ws' && <WorksheetView data={ws.data} loading={ws.loading} error={ws.error} onRetry={ws.retry} />}
      </>}
    </Async>
    {regimeOpen && decl && <RegimeDialog decl={decl} year={year} onClose={() => setRegimeOpen(false)} onDone={() => { setRegimeOpen(false); void d.reload(); void ws.reload(); }} />}
    {review && <ReviewDialog {...review} onClose={() => setReview(null)} onDone={() => { setReview(null); void d.reload(); void ws.reload(); }} />}
  </div>;
}

function RegimeDialog({ decl, year, onClose, onDone }: { decl: Declaration; year: number; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [regime, setRegime] = useState<Regime>(decl.regime);
  const [lock, setLock] = useState<'window' | 'lock' | 'unlock'>('window');
  const [busy, setBusy] = useState(false);
  async function save() {
    setBusy(true);
    const r = await svc.regimeSet(decl.employee.id, year, regime, lock === 'window' ? null : lock === 'lock');
    setBusy(false);
    if (!r.ok) { toast.err(explain(r)); return; }
    toast.result(r); onDone();
  }
  return <Modal guard open title="Change tax regime" onClose={onClose}
    footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn btn-primary" disabled={busy} onClick={() => void save()}>Save</button></>}>
    <div className="stack">
      <SelectField label="Regime" value={regime} onChange={(v) => setRegime(v as Regime)} allowEmpty={false}
        options={[{ value: 'NEW', label: 'New regime (lower rates, few deductions)' }, { value: 'OLD', label: 'Old regime (higher rates, deductions such as 80C, HRA, home loan)' }]}
        info="The new regime has lower slab rates but allows only the standard deduction. The old regime allows HRA, section 123 (old 80C), health insurance, home loan interest and more. The worksheet tab shows which one saves this employee more." />
      <SelectField label="Employee can change it" value={lock} onChange={(v) => setLock(v as typeof lock)} allowEmpty={false}
        options={[{ value: 'window', label: 'Only while the regime window is open' }, { value: 'lock', label: 'No, lock this choice' }, { value: 'unlock', label: 'Yes, even outside the window' }]} />
      <div className="small muted">You can change the regime at any time. Automatic TDS uses the new regime from the next payroll run.</div>
    </div>
  </Modal>;
}

function ReviewDialog({ item, approve, onClose, onDone }: { item: DeclarationItem; approve: boolean; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [amount, setAmount] = useState(item.proof_amount ?? item.declared_amount);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [errs, setErrs] = useState<Record<string, string>>({});
  async function save() {
    if (!approve && !note.trim()) { setErrs({ review_note: 'Tell the employee why the proof is rejected.' }); return; }
    setBusy(true);
    const r = await svc.proofReview(item.id, approve, amount, note);
    setBusy(false); setErrs(fieldErrors(r));
    if (!r.ok) { toast.err(explain(r)); return; }
    toast.result(r); onDone();
  }
  return <Modal open title={approve ? 'Approve proof' : 'Reject proof'} onClose={onClose}
    footer={<><button className="btn" onClick={onClose}>Cancel</button><button className={`btn ${approve ? 'btn-primary' : 'btn-danger'}`} disabled={busy} onClick={() => void save()}>{approve ? 'Approve' : 'Reject'}</button></>}>
    <div className="stack">
      <KeyValues rows={[['Section', item.section_label], ['Declared', fmtInr(item.declared_amount)], ['Proof amount', fmtInr(item.proof_amount)]]} />
      {item.proof_url && <a href={item.proof_url} target="_blank" rel="noopener noreferrer" onClick={imageLinkClick(item.proof_url, `${item.section_label} proof`)}><ExternalLink size={14} /> Open the proof</a>}
      {approve && <TextField label="Approved amount (₹)" value={amount} onChange={setAmount} error={errs.approved_amount}
        hint="Can be lower than the proof amount if only part of it qualifies." />}
      <TextField label={approve ? 'Note (optional)' : 'Reason'} value={note} onChange={setNote} error={errs.review_note} required={!approve} />
    </div>
  </Modal>;
}

function WsColumn({ w, recommended, selected }: { w: Worksheet; recommended: boolean; selected: boolean }) {
  const rows: [string, string][] = [
    ['Salary for the year', fmtInr(w.income.gross_salary)],
    ['HRA exemption', fmtInr(w.exemptions.hra)],
    ['Standard deduction', fmtInr(w.deductions.standard_deduction)],
    ['Professional tax', fmtInr(w.deductions.professional_tax)],
    ['Investments and claims', fmtInr(w.deductions.chapter_total)],
    ['Home loan interest', fmtInr(w.deductions.home_loan_interest)],
    ['Taxable income', fmtInr(w.taxable_income)],
    ['Tax on slabs', fmtInr(w.tax.slab_tax)],
    ['Rebate', fmtInr(w.tax.rebate)],
    ['Surcharge', fmtInr(w.tax.surcharge)],
    ['Cess', fmtInr(w.tax.cess)],
  ];
  return <Card className={recommended ? 'ws-recommended' : ''}><div className="stack">
    <div className="row-between"><b>{regimeLabel(w.regime)}</b><span className="row-actions">{selected && <ToneBadge tone="info">Chosen</ToneBadge>}{recommended && <ToneBadge tone="good">Lower tax</ToneBadge>}</span></div>
    <KeyValues rows={rows} />
    <div className="row-between"><b>Tax for the year</b><b>{fmtInr(w.tax.total_tax)}</b></div>
    <KeyValues rows={[
      ['TDS deducted so far', fmtInr(w.tds.deducted_so_far)], ['Previous employer TDS', fmtInr(w.tds.previous_employer_tds)],
      ['Still to deduct', fmtInr(w.tds.remaining)], ['Months left', String(w.tds.months_left)], ['About per month', fmtInr(w.tds.monthly_estimate)],
    ]} />
    {w.deductions.chapter.length > 0 && <details><summary className="small">Investments counted</summary>
      <table className="table small"><thead><tr><th>Section</th><th>Declared</th><th>Counted</th><th>Limit</th></tr></thead>
        <tbody>{w.deductions.chapter.map((c) => <tr key={c.section}><td>{c.label}{c.note && <div className="muted">{c.note}</div>}</td><td>{fmtInr(c.declared)}</td><td>{fmtInr(c.allowed)}</td><td>{c.limit ? fmtInr(c.limit) : 'No limit'}</td></tr>)}</tbody></table>
    </details>}
    {w.exemptions.hra_working?.explanation && <div className="small muted">HRA: {w.exemptions.hra_working.explanation}</div>}
  </div></Card>;
}

function WorksheetView({ data, loading, error, onRetry }: { data: import('../../models/tax').RegimeComparison | null; loading: boolean; error: string | null; onRetry: () => void }) {
  return <Async loading={loading} error={error} hasData={!!data} onRetry={onRetry}>
    {data && <div className="stack">
      <Banner kind="info">
        {data.recommended_regime && data.saving_with_recommended && Number(data.saving_with_recommended) > 0
          ? <>The <b>{regimeLabel(data.recommended_regime).toLowerCase()}</b> saves {fmtInr(data.saving_with_recommended)} this year. </>
          : 'Both regimes give the same tax. '}
        Figures use {data.old?.basis ?? data.new?.basis ?? 'declared amounts'}.
        <InfoTip label="How this is worked out">Salary already paid this year, plus the full monthly package for the months left, plus any previous employer salary. Then exemptions and deductions allowed in that regime, slab tax, rebate, surcharge and 4% cess.</InfoTip>
      </Banner>
      {data.errors && Object.entries(data.errors).map(([k, v]) => <Banner key={k} kind="warn">{regimeLabel(k.toUpperCase())}: {v}</Banner>)}
      <div className="grid-2">
        {data.old && <WsColumn w={data.old} recommended={data.recommended_regime === 'OLD'} selected={data.selected_regime === 'OLD'} />}
        {data.new && <WsColumn w={data.new} recommended={data.recommended_regime === 'NEW'} selected={data.selected_regime === 'NEW'} />}
      </div>
    </div>}
  </Async>;
}

