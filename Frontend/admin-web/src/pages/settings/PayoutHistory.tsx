import { useEffect, useRef, useState } from 'react';
import { approvalCancel } from '../../services/approvals';
import { useConfirm } from '../../components/ConfirmDialog';
import { RefreshCw } from 'lucide-react';
import { StatusBadge } from '../../components/Badge';
import { DataTable } from '../../components/DataTable';
import { Async } from '../../components/EmptyState';
import { SelectField, TextField } from '../../components/Field';
import { FilterBar, FilterSelect } from '../../components/FilterBar';
import { Modal } from '../../components/Modal';
import { Banner, Card, PageHeader } from '../../components/Page';
import { useToast } from '../../components/Toast';
import { useAuth } from '../../core/auth';
import { fmtDateTime, fmtInr } from '../../core/format';
import { explain } from '../../core/helpers';
import { useApi } from '../../core/useApi';
import { listPayouts, PAYOUT_SOURCE_PERMISSIONS, resolvePayoutReview } from '../../services/disbursements';
import type { PaymentSource, Payout, PayoutHistoryRow, ReviewOutcome } from '../../services/disbursements';

const PAGE_SIZE = 50;
const sourceOptions: { value: PaymentSource; label: string }[] = [
  { value: 'SALARY', label: 'Salary' },
  { value: 'EXPENSE', label: 'Expense' },
  { value: 'RECURRING_EXPENSE', label: 'Recurring expense' },
  { value: 'SETTLEMENT', label: 'Full & final settlement' },
  { value: 'LOAN', label: 'Loan / salary advance' },
  { value: 'REIMBURSEMENT', label: 'Reimbursement' },
];
const statusOptions: { value: Payout['status']; label: string }[] = [
  { value: 'RESERVED', label: 'Reserved' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'UNKNOWN', label: 'Unconfirmed' },
  { value: 'SUCCEEDED', label: 'Succeeded' },
  { value: 'FAILED', label: 'Failed' },
  { value: 'REVIEW_REQUIRED', label: 'Review required' },
  { value: 'AWAITING_APPROVAL', label: 'Waiting for approval' },
  { value: 'CANCELLED', label: 'Cancelled' },
];
const sourceLabel = (value: PaymentSource) => sourceOptions.find((option) => option.value === value)?.label ?? value;

export default function PayoutHistory() {
  const { profile } = useAuth();
  return <History key={profile?.organization?.id} />;
}

function History() {
  const { can } = useAuth();
  const [source, setSource] = useState<PaymentSource | ''>('');
  const [status, setStatus] = useState<Payout['status'] | ''>('');
  const [mode, setMode] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);
  const [review, setReview] = useState<PayoutHistoryRow | null>(null);
  const validDates = !from || !to || from <= to;
  const history = useApi(() => validDates ? listPayouts({
    source_type: source || undefined, status: status || undefined,
    sandbox: mode ? mode === 'sandbox' : undefined,
    from_date: from || undefined, to_date: to || undefined, page, page_size: PAGE_SIZE,
  }) : Promise.resolve({ ok: false, status: 0, message: 'The end date must be on or after the start date.', data: null, errors: {}, raw: {} }),
  [source, status, mode, from, to, page]);
  const withdrawToast = useToast();
  const withdrawConfirm = useConfirm();
  async function withdraw(row: PayoutHistoryRow) {
    if (!row.approval?.request_id) return;
    if (!(await withdrawConfirm({ title: 'Withdraw payout', message: 'The held amount is released and nothing is sent.', confirmText: 'Withdraw', danger: true }))) return;
    const r = await approvalCancel(row.approval.request_id);
    withdrawToast.result(r);
    if (r.ok) void history.retry();
  }

  const pagination = history.data?.pagination;
  const totalPages = pagination?.total_pages;
  useEffect(() => {
    if (!history.loading && !history.error && pagination?.page === page && totalPages !== undefined) {
      const last = Math.max(1, totalPages);
      if (page > last) setPage(last);
    }
  }, [history.loading, history.error, page, pagination?.page, totalPages]);

  const canResolve = (row: PayoutHistoryRow) => row.status === 'REVIEW_REQUIRED'
    && can('disbursement.initiate') && can(PAYOUT_SOURCE_PERMISSIONS[row.source_type]);

  return (
    <div className="page stack">
      <PageHeader title="Payout History" subtitle="Track Direct Pay attempts and review payouts that need reconciliation."
        actions={<button type="button" className="btn" disabled={history.loading || !validDates} onClick={history.retry}><RefreshCw size={16} /> Refresh</button>} />
      <Card>
        <FilterBar>
          <FilterSelect placeholder="All sources" options={sourceOptions.filter((option) => can(PAYOUT_SOURCE_PERMISSIONS[option.value]))}
            value={source} onChange={(value) => { setSource(value as PaymentSource | ''); setPage(1); }} />
          <FilterSelect placeholder="All statuses" options={statusOptions} value={status}
            onChange={(value) => { setStatus(value as Payout['status'] | ''); setPage(1); }} />
          <FilterSelect placeholder="All modes" options={[{ value: 'sandbox', label: 'Sandbox' }, { value: 'live', label: 'Live' }]}
            value={mode} onChange={(value) => { setMode(value); setPage(1); }} />
          <input className="input" type="date" aria-label="From date" value={from} style={{ width: 150 }}
            onChange={(event) => { setFrom(event.target.value); setPage(1); }} />
          <input className="input" type="date" aria-label="To date" value={to} style={{ width: 150 }}
            onChange={(event) => { setTo(event.target.value); setPage(1); }} />
        </FilterBar>
      </Card>
      <Async loading={history.loading} error={history.error} hasData={!history.loading && !history.error && !!history.data}
        onRetry={validDates ? history.retry : undefined}>
        {history.data && validDates && <Card>
          <DataTable rows={history.data.items} rowKey={(row) => row.payout_id} pageSize={PAGE_SIZE}
            emptyTitle="No payouts found" emptyHint="Try changing the filters."
            columns={[
              { header: 'Created', render: (row) => fmtDateTime(row.created_at) },
              { header: 'Source', render: (row) => <>{sourceLabel(row.source_type)}<div className="muted small">{row.requested_by?.name}</div></> },
              { header: 'Amount', render: (row) => fmtInr(row.amount) },
              { header: 'Provider', render: (row) => <>{row.provider === 'RAZORPAYX' ? 'RazorpayX' : 'Cashfree'}<div className="muted small">{row.sandbox ? 'Sandbox' : 'Live'} · {row.payment_mode === 'UPI' ? 'UPI' : 'Bank transfer'}</div></> },
              { header: 'Status', render: (row) => <StatusBadge status={row.status} label={statusOptions.find((option) => option.value === row.status)?.label} /> },
              { header: 'Reference', render: (row) => row.provider_reference || '—' },
            ]}
            actions={[
              ...(history.data.items.some(canResolve) ? [{ label: 'Resolve review', hidden: (row: PayoutHistoryRow) => !canResolve(row), onClick: setReview }] : []),
              // batch 28: the maker withdraws a payout held for a checker; the checker approves in the Approvals inbox
              { label: 'Withdraw payout', danger: true, hidden: (row: PayoutHistoryRow) => row.status !== 'AWAITING_APPROVAL' || !row.approval?.request_id, onClick: (row: PayoutHistoryRow) => void withdraw(row) },
            ]} />
          {!!pagination?.total && <div className="row-between">
            <span className="small muted">Page {pagination.page} of {pagination.total_pages} · {pagination.total} payouts</span>
            <div className="row-actions">
              <button type="button" className="btn btn-sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
              <button type="button" className="btn btn-sm" disabled={page >= pagination.total_pages} onClick={() => setPage(page + 1)}>Next</button>
            </div>
          </div>}
        </Card>}
      </Async>
      {review && canResolve(review) && <ReviewDialog row={review} onClose={() => setReview(null)}
        onDone={() => { setReview(null); void history.retry(); }} />}
    </div>
  );
}

function ReviewDialog({ row, onClose, onDone }: { row: PayoutHistoryRow; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [outcome, setOutcome] = useState<ReviewOutcome | ''>('');
  const [reason, setReason] = useState('');
  const [reference, setReference] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const lock = useRef(false);

  async function submit() {
    if (!outcome || !reason.trim() || !confirmed || lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    const result = await resolvePayoutReview({
      payout_id: row.payout_id, outcome, reason: reason.trim(),
      ...(outcome === 'SUCCEEDED' && reference.trim() ? { reference: reference.trim() } : {}),
    });
    lock.current = false;
    setBusy(false);
    if (!result.ok || !result.data) { setError(explain(result)); return; }
    toast.ok(`Review resolved · ${result.data.erp_change}`);
    onDone();
  }

  return (
    <Modal open title="Resolve payout review" onClose={() => { if (!lock.current) onClose(); }} closeOnOverlay={false}
      footer={<>
        <button type="button" className="btn" onClick={onClose} disabled={busy}>Cancel</button>
        <button type="button" className="btn btn-primary" disabled={busy || !outcome || !reason.trim() || !confirmed}
          onClick={() => void submit()}>{busy ? 'Resolving…' : 'Confirm resolution'}</button>
      </>}>
      <div className="stack">
        <p><strong>{sourceLabel(row.source_type)}</strong> · {fmtInr(row.amount)} · {row.sandbox ? 'Sandbox' : 'Live'}</p>
        {row.provider_reference && <p className="small muted">Existing reference {row.provider_reference}</p>}
        <SelectField label="Outcome" required placeholder="Select the verified outcome"
          options={[{ value: 'SUCCEEDED', label: 'Succeeded · money reached the recipient' }, { value: 'FAILED', label: 'Failed · money did not arrive or was returned' }]}
          value={outcome} disabled={busy} onChange={(value) => { setOutcome(value as ReviewOutcome | ''); setConfirmed(false); }} />
        <TextField label="Reason" required multiline value={reason} disabled={busy} onChange={setReason} />
        {outcome === 'SUCCEEDED' && !row.sandbox && <TextField label="Bank reference (UTR)" value={reference} disabled={busy}
          hint="Required if the ERP needs to record the payment and there is no saved reference." onChange={setReference} />}
        {outcome && !row.sandbox && <Banner kind="warn">{outcome === 'SUCCEEDED'
          ? 'This can record a payment in the ERP.' : 'This can remove the recorded payment and make the balance payable again.'}</Banner>}
        <label className="check-inline"><input type="checkbox" checked={confirmed} disabled={busy || !outcome}
          onChange={(event) => setConfirmed(event.target.checked)} /> I verified the outcome with the bank or payout provider.</label>
        {error && <Banner kind="error">{error}</Banner>}
      </div>
    </Modal>
  );
}
