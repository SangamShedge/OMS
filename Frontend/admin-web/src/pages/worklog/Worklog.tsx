import { useState } from 'react';
import { ApprovalSteps, approvalHint } from '../../components/ApprovalSteps';
import { useSearchParams } from 'react-router-dom';
import { Download } from 'lucide-react';
import { Async } from '../../components/EmptyState';
import { ToneBadge } from '../../components/Badge';
import { DataTable } from '../../components/DataTable';
import { DateRangeBar, rangeOf } from '../../components/DateRangeBar';
import { EmployeeFilter } from '../../components/EmployeePicker';
import { FilterBar, FilterSelect, SearchBox } from '../../components/FilterBar';
import { Modal } from '../../components/Modal';
import { FileLink } from '../../components/FileLink';
import { Banner, Card, KeyValues, PageHeader } from '../../components/Page';
import { Tabs } from '../../components/Tabs';
import { TextField } from '../../components/Field';
import { useToast } from '../../components/Toast';
import { useAuth } from '../../core/auth';
import { fmtDate, fmtDateTime, fmtMinutes } from '../../core/format';
import { decodeId, encodeId as encodeEntry } from '../../core/idcode';
import { explain } from '../../core/helpers';
import { useApi } from '../../core/useApi';
import { downloadBlob } from '../../core/xlsx';
import * as svc from '../../services/worklog';
import { FilterInput } from '../reports/FilterInput';
import { ReportTable } from '../reports/ReportTable';
import '../reports/reports.css';

const statuses = [{ value: 'SUBMITTED', label: 'Submitted' }, { value: 'APPROVED', label: 'Verified' },
  { value: 'RETURNED', label: 'Returned' }, { value: 'DRAFT', label: 'Draft' }];

export default function Worklog() {
  const { profile } = useAuth();
  return <Diary key={profile?.organization?.id} />;
}

function Diary() {
  const { can } = useAuth();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const id = decodeId(params.get('focus') ?? undefined);
  const [view, setView] = useState('entries');
  const [range, setRange] = useState(() => rangeOf('lastSevenDays'));
  const [employee, setEmployee] = useState('');
  const [category, setCategory] = useState('');
  const [project, setProject] = useState('');
  const [scope, setScope] = useState('');
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [offDay, setOffDay] = useState(false);
  const [page, setPage] = useState(1);
  const [exporting, setExporting] = useState(false);
  const categories = useApi(svc.workCategoryOptions);
  const filters: svc.WorklogFilters = {
    from_date: range.from_date, to_date: range.to_date, employee_id: employee ? Number(employee) : undefined,
    category_id: category ? Number(category) : undefined, project_id: project ? Number(project) : undefined, scope, status: view === 'summary' && status === 'DRAFT' ? '' : status, search, off_day_only: offDay,
  };
  const filterKey = JSON.stringify(filters);
  const summary = view === 'summary';
  const set = <T,>(setter: (value: T) => void) => (value: T) => { setter(value); setPage(1); };

  async function download() {
    if (exporting) return;
    setExporting(true);
    try {
      const result = await svc.worklogExport(filters, summary);
      if (result.ok && result.data) downloadBlob(result.data.blob, result.data.filename);
      else toast.err(explain(result));
    } finally { setExporting(false); }
  }

  return <div className="page stack">
    <PageHeader title="Work diary" subtitle="Review work entries and compare reported time."
      actions={<button className="btn" disabled={exporting} onClick={() => void download()}><Download size={16} /> {exporting ? 'Exporting…' : 'Download Excel'}</button>} />
    <Tabs active={view} onChange={set(setView)} tabs={[{ id: 'entries', label: 'Entries' }, { id: 'summary', label: 'Summary' }]} />
    <Card>
      <div className="stack-sm">
        <DateRangeBar value={range} onChange={set(setRange)} showLastSevenDays maxToday />
        <FilterBar>
          <SearchBox placeholder="Search work entries" onSearch={set(setSearch)} />
          <FilterSelect value={scope} onChange={set(setScope)} placeholder="Default scope" options={[
            ...(can('worklog.view_all') ? [{ value: 'all', label: 'Everyone' }] : []),
            ...(can('worklog.view_team') ? [{ value: 'team', label: 'My team' }] : []),
          ]} />
          <EmployeeFilter value={employee} onChange={set(setEmployee)} />
          <FilterSelect value={filters.status ?? ''} onChange={set(setStatus)} placeholder="All statuses" options={summary ? statuses.filter((item) => item.value !== 'DRAFT') : statuses} />
          <FilterSelect value={category} onChange={set(setCategory)} placeholder="All categories"
            options={(categories.data?.categories ?? []).map((item) => ({ value: String(item.id), label: item.name }))} />
          <FilterInput f={{ key: 'project_id', type: 'project' }} value={project} onChange={(value) => set(setProject)(String(value))} />
          <label className="check-inline"><input type="checkbox" checked={offDay} onChange={(event) => set(setOffDay)(event.target.checked)} /> Off-day entries</label>
        </FilterBar>
      </div>
    </Card>
    {summary ? <Summary key={filterKey} filters={filters} /> : (
      <Entries key={filterKey} filters={filters} page={page} setPage={setPage} id={id}
        open={(entry) => setParams({ focus: entry })} close={() => setParams({})} />
    )}
    {summary && id && <EntryDialog id={id} close={() => setParams({})} refreshed={() => setView('entries')} />}
  </div>;
}

function Entries({ filters, page, setPage, id, open, close }: {
  filters: svc.WorklogFilters; page: number; setPage: (page: number) => void;
  id: number | null; open: (id: string) => void; close: () => void;
}) {
  const entries = useApi(() => svc.worklogList(filters, page), [page]);
  const pagination = entries.raw.pagination as { total_pages: number; total: number } | undefined;
  return <Card flush>
    <Async loading={entries.loading} error={entries.error} hasData={!!entries.data && !entries.error && !entries.loading} onRetry={entries.retry}>
      <DataTable rows={entries.data ?? []} rowKey={(row) => row.id} pageSize={20} emptyTitle="No work entries"
        onRowClick={(row) => open(encodeEntry(row.id))}
        actions={[{ label: 'View entry', onClick: (row) => open(encodeEntry(row.id)) }]}
        columns={[
          { header: 'Date', render: (row) => fmtDate(row.work_date) },
          { header: 'Employee', render: (row) => <><b>{row.employee.name}</b><div className="small muted">{row.employee.employee_code}</div></> },
          { header: 'Work', render: (row) => <><b>{row.title}</b><div className="small muted">{[row.category?.name, row.project?.project_name].filter(Boolean).join(' · ')}</div></> },
          { header: 'Hours', render: (row) => fmtMinutes(Math.round(row.hours * 60)) },
          { header: 'Status', render: (row) => <><ToneBadge tone={row.status === 'APPROVED' ? 'good' : row.status === 'SUBMITTED' ? 'pending' : 'neutral'}>{row.status_display}</ToneBadge>{approvalHint(row.approval) && <div className="small muted">{approvalHint(row.approval)}</div>}</> },
        ]} />
      {(page > 1 || (pagination?.total_pages ?? 0) > 1) && <div className="record-pagination row-between">
        <span className="small muted">Page {page} · {pagination?.total ?? 0} entries</span>
        <div className="row-actions">
          <button className="btn btn-sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
          <button className="btn btn-sm" disabled={page >= (pagination?.total_pages ?? 0)} onClick={() => setPage(page + 1)}>Next</button>
        </div>
      </div>}
    </Async>
    {id && <EntryDialog key={id} id={id} close={close} refreshed={() => void entries.retry()} />}
  </Card>;
}

function Summary({ filters }: { filters: svc.WorklogFilters }) {
  const query = useApi(() => svc.worklogSummary(filters));
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(25);
  const data = query.data;
  return <Card flush><Async loading={query.loading} error={query.error} hasData={!!data} onRetry={query.retry}>
    {data && <ReportTable data={{ ...data, rows: data.rows.slice((page - 1) * size, page * size),
      pagination: { page, page_size: size, total_rows: data.rows.length, total_pages: Math.ceil(data.rows.length / size) } }}
      onPage={setPage} onSize={(next) => { setSize(next); setPage(1); }} busy={query.loading} />}
  </Async></Card>;
}

function EntryDialog({ id, close, refreshed }: { id: number; close: () => void; refreshed: () => void }) {
  const query = useApi(() => svc.worklogDetail(id), [id]);
  const toast = useToast();
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const entry = query.data;
  async function review(action: 'APPROVE' | 'RETURN') {
    if (busy || !entry?.actions.can_review || (action === 'RETURN' && !comment.trim())) return;
    setBusy(true); setError('');
    const result = await svc.worklogReview([id], action, comment.trim());
    setBusy(false);
    if (!result.ok) { setError(explain(result)); return; }
    toast.result(result); refreshed(); close();
  }

  return <Modal open title={entry?.title || 'Work entry'} width={640} onClose={() => { if (!busy) close(); }}
    footer={<>
      <button className="btn" disabled={busy} onClick={close}>Close</button>
      {entry?.actions.can_review && <>
        <button className="btn" disabled={busy || !comment.trim()} onClick={() => void review('RETURN')}>Return for changes</button>
        <button className="btn btn-primary" disabled={busy} onClick={() => void review('APPROVE')}>Verify</button>
      </>}
    </>}>
    <Async loading={query.loading} error={query.error} hasData={!!entry} onRetry={query.retry}>
      {entry && <div className="stack">
        <KeyValues rows={[
          ['Employee', entry.employee.name], ['Date', fmtDate(entry.work_date)], ['Status', entry.status_display],
          ['Category', entry.category?.name || '—'], ['Project', entry.project?.project_name || '—'],
          ['Task', entry.task?.title || '—'], ['Hours', String(entry.hours)],
          ['Time', [entry.start_time, entry.end_time].filter(Boolean).join(' – ') || '—'],
          ['Location', entry.location?.address || (entry.location ? `${entry.location.latitude}, ${entry.location.longitude}` : '—')],
          ['Reviewed by', entry.reviewed_by_name || '—'],
        ]} />
        <ApprovalSteps approval={entry.approval} />
        {entry.off_day && <Banner kind="warn">This entry was logged on an off day.</Banner>}
        {entry.description && <p style={{ whiteSpace: 'pre-wrap' }}>{entry.description}</p>}
        {entry.attachments?.map((file) => <FileLink key={file.id} file={file.url}>{file.name}</FileLink>)}
        {entry.history?.length ? <section><h3>History</h3><ul>{entry.history.map((item) => (
          <li key={item.id}>{item.action} · {item.by_name || 'System'} · {fmtDateTime(item.at)}{item.comment && <div>{item.comment}</div>}</li>
        ))}</ul></section> : null}
        {entry.actions.can_review && <TextField label="Review comment" hint="Required when returning an entry." value={comment} onChange={setComment} multiline disabled={busy} />}
      </div>}
    </Async>
    {error && <Banner kind="error">{error}</Banner>}
  </Modal>;
}
