import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { CalendarPlus, Download, Eye, Mail, Pencil, Plus, ThumbsUp, UserCheck, X as XIcon } from 'lucide-react';
import { PageHeader, Card } from '../../components/Page';
import { Async } from '../../components/EmptyState';
import { DataTable } from '../../components/DataTable';
import { FilterBar, FilterSelect, SearchBox } from '../../components/FilterBar';
import { StatusBadge } from '../../components/Badge';
import { CheckField } from '../../components/Field';
import { useRefs } from '../../components/useRefs';
import { useAuth } from '../../core/auth';
import { useApi } from '../../core/useApi';
import { encodeId } from '../../core/idcode';
import { fmtDate, fmtDateTime } from '../../core/format';
import { downloadBlob } from '../../core/xlsx';
import { useToast } from '../../components/Toast';
import { useConfirm } from '../../components/ConfirmDialog';
import { explain } from '../../core/helpers';
import { BulkDialog, BulkResult } from './BulkDialogs';
import type { BulkAction, BulkAnswer } from '../../services/recruitment';
import * as svc from '../../services/recruitment';
import { SOURCES, STAGES, STATUSES } from '../../models/recruitment';
import type { ApplicantRow, AStatus } from '../../models/recruitment';
import { StatusDialog } from './StatusDialog';
import { STAGE_TEXT, position, pretty, statusMoves } from './recruitLabels';
import './recruitment.css';
import { CapNote } from '../../components/CapNote';

/** Recruitment → Applicants. Filters live in the address (?stage=…) so the dashboard tiles can link here. */
export default function ApplicantList() {
  const nav = useNavigate();
  const { can } = useAuth();
  const [sp, setSp] = useSearchParams();
  const stage = sp.get('stage') ?? '', status = sp.get('status') ?? '', source = sp.get('source') ?? '', dept = sp.get('dept') ?? '';
  const openingId = sp.get('job_opening_id') ?? '', referredById = sp.get('referred_by_id') ?? '';
  const mine = sp.get('mine') === '1', viaLink = sp.get('applied_via_link') === '1';
  const [search, setSearch] = useState('');
  const set = (k: string, v: string) => { const n = new URLSearchParams(sp); if (v) n.set(k, v); else n.delete(k); setSp(n, { replace: true }); };
  const refs = useRefs();
  const filters = {
    search: search || undefined, stage: stage || undefined, status: status || undefined, source: source || undefined,
    department_id: dept ? Number(dept) : undefined, assigned_to_me: mine || undefined,
    job_opening_id: openingId ? Number(openingId) : undefined,
    referred_by_id: referredById ? Number(referredById) : undefined,
    applied_via_link: viaLink || undefined,
  };
  const list = useApi(() => svc.applicantList(filters), [search, stage, status, source, dept, mine, openingId, referredById, viaLink]);
  const [move, setMove] = useState<{ id: number; name: string; to: AStatus; label: string; danger?: boolean } | null>(null);
  const sum = list.raw.summary as { total: number } | undefined;
  const rows = useMemo(() => list.data ?? [], [list.data]);
  const open = (a: ApplicantRow) => nav(`/recruitment/applicants/${encodeId(a.id)}`);
  const toast = useToast(); const confirm = useConfirm();
  const canStatus = can('applicant.status_update'), canUpdate = can('applicant.update');
  const canBulk = canStatus || canUpdate;
  const [sel, setSel] = useState<number[]>([]);
  const [bulk, setBulk] = useState<BulkAction | null>(null);
  const [answer, setAnswer] = useState<BulkAnswer | null>(null);
  const [exporting, setExporting] = useState(false);
  const names = useMemo(() => new Map(rows.map((a) => [a.id, `${a.full_name} (${a.applicant_code})`])), [rows]);
  const allOn = rows.length > 0 && rows.every((a) => sel.includes(a.id));
  const toggle = (id: number) => setSel((x) => (x.includes(id) ? x.filter((y) => y !== id) : [...x, id]));
  const finish = (a: BulkAnswer) => { setBulk(null); setAnswer(a); setSel([]); list.reload(); };
  async function shortlist() {
    if (!(await confirm({ title: 'Shortlist', message: `Shortlist ${sel.length} applicant(s)? Only pending applicants change.`, confirmText: 'Shortlist' }))) return;
    const r = await svc.applicantBulk(sel, 'SHORTLIST');
    if (!r.ok || !r.data) { toast.err(explain(r)); return; }
    finish(r.data);
  }
  async function exportXlsx() {
    setExporting(true);
    const r = await svc.applicantExport(filters);
    setExporting(false);
    if (!r.ok || !r.data) { toast.err(explain(r)); return; }
    downloadBlob(r.data.blob, r.data.filename || 'applicants.xlsx');
  }

  return (
    <div className="page recruit-page">
      <PageHeader title="Applicants" subtitle={sum ? `${sum.total} in total` : undefined}
        actions={<>
          <button className="btn" disabled={exporting} onClick={() => void exportXlsx()}><Download size={16} /> {exporting ? 'Exporting…' : 'Export'}</button>
          {can('applicant.create') && <button className="btn btn-primary" onClick={() => nav('/recruitment/applicants/new')}><Plus size={16} /> Add applicant</button>}
        </>} />
      {answer && <BulkResult answer={answer} names={names} onClose={() => setAnswer(null)} />}
      <Card flush>
        <FilterBar>
          <SearchBox onSearch={setSearch} placeholder="Search name, code, email, mobile, skills" />
          <FilterSelect value={stage} onChange={(v) => set('stage', v)} placeholder="Any stage" options={STAGES.map((s) => ({ value: s, label: STAGE_TEXT[s] }))} />
          <FilterSelect value={status} onChange={(v) => set('status', v)} placeholder="Any status" options={STATUSES.map((s) => ({ value: s, label: pretty(s) }))} />
          <FilterSelect value={dept} onChange={(v) => set('dept', v)} placeholder="Any department" options={refs.departments} />
          <FilterSelect value={source} onChange={(v) => set('source', v)} placeholder="Any source" options={SOURCES.map((s) => ({ value: s, label: pretty(s) }))} />
          <CheckField label="Assigned to me" checked={mine} onChange={(v) => set('mine', v ? '1' : '')} />
          <CheckField label="Via link" checked={viaLink} onChange={(v) => set('applied_via_link', v ? '1' : '')} />
        </FilterBar>
        {canBulk && sel.length > 0 && (
          <div className="bulk-bar" role="toolbar" aria-label="Bulk actions">
            <b>{sel.length} selected</b>
            {canStatus && <button className="btn btn-sm" onClick={() => void shortlist()}><ThumbsUp size={14} /> Shortlist</button>}
            {canStatus && <button className="btn btn-sm" onClick={() => setBulk('REJECT')}><XIcon size={14} /> Reject</button>}
            {canUpdate && <button className="btn btn-sm" onClick={() => setBulk('SCHEDULE')}><CalendarPlus size={14} /> Schedule</button>}
            {canUpdate && <button className="btn btn-sm" onClick={() => setBulk('EMAIL')}><Mail size={14} /> Email</button>}
            <button className="btn btn-sm btn-ghost" onClick={() => setSel([])}>Clear</button>
          </div>
        )}
        <Async loading={list.loading} error={list.error} hasData={!!list.data} onRetry={list.retry}><CapNote raw={list.raw} what="applicants" />
          {canBulk && rows.length > 0 && <div style={{ padding: '8px 14px 0' }}><CheckField label={allOn ? 'Unselect all' : `Select all ${rows.length}`} checked={allOn} onChange={(v) => setSel(v ? rows.slice(0, 200).map((a) => a.id) : [])} /></div>}
          <DataTable rows={rows} rowKey={(a) => a.id} onRowClick={open}
            emptyTitle="No applicants found" emptyHint={can('applicant.create') ? 'Add the first applicant, or clear the filters.' : 'Try clearing the filters.'}
            emptyAction={can('applicant.create') ? { label: 'Add applicant', onClick: () => nav('/recruitment/applicants/new') } : undefined}
            columns={[
              ...(canBulk ? [{ header: ' ', className: 'sel-cell', render: (a: ApplicantRow) => <span onClick={(e) => e.stopPropagation()}><input type="checkbox" checked={sel.includes(a.id)} onChange={() => toggle(a.id)} aria-label={`Select ${a.full_name}`} /></span> }] : []),
              { header: 'Applicant', render: (a) => <div><b>{a.full_name}</b><div className="small muted">{a.applicant_code}{a.applied_via_link ? ' · via link' : ''}{a.referrer ? ` · ref: ${a.referrer.name}` : ''}</div></div> },
              { header: 'Position', render: (a) => <div>{a.job_opening?.title ?? position(a)}<div className="small muted">{a.department?.name ?? ''}</div></div>, hideOnMobile: true },
              { header: 'Applied', render: (a) => fmtDate(a.applied_on), hideOnMobile: true },
              { header: 'Next interview', render: (a) => a.next_interview ? <div>{a.next_interview.round_name}<div className="small muted">{a.next_interview.scheduled_at ? fmtDateTime(a.next_interview.scheduled_at) : 'No time set'}</div></div> : <span className="muted">—</span>, hideOnMobile: true },
              { header: 'Rounds', render: (a) => a.rounds_total ? <div>{a.rounds_done ?? 0}/{a.rounds_total}{a.last_result && <div className="small muted">{a.last_result.round_name}: {pretty(a.last_result.result)}</div>}</div> : (a.last_result ? <span className="small">{a.last_result.round_name}: {pretty(a.last_result.result)}</span> : <span className="muted">—</span>), hideOnMobile: true },
              { header: 'Stage', render: (a) => <StatusBadge status={a.stage} label={STAGE_TEXT[a.stage]} /> },
              { header: 'Status', render: (a) => <StatusBadge status={a.status} /> },
            ]}
            actions={[
              { label: 'View', icon: <Eye size={16} />, inline: true, onClick: open },
              { label: 'Edit', icon: <Pencil size={16} />, hidden: (a) => !can('applicant.update') || a.stage === 'COMPLETED', onClick: (a) => nav(`/recruitment/applicants/${encodeId(a.id)}/edit`) },
              { label: 'View employee', icon: <UserCheck size={16} />, hidden: (a) => !a.employee, onClick: (a) => nav(`/employees/${encodeId(a.employee!)}`) },
              ...(['SHORTLISTED', 'SELECTED', 'PENDING', 'REJECTED', 'WITHDRAWN'] as AStatus[]).map((to) => ({
                label: to === 'SELECTED' ? 'Select for verification' : to === 'PENDING' ? 'Reopen / back to pending' : to === 'SHORTLISTED' ? 'Shortlist' : to === 'REJECTED' ? 'Reject' : 'Mark withdrawn',
                danger: to === 'REJECTED' || to === 'WITHDRAWN',
                hidden: (a: ApplicantRow) => !can('applicant.status_update') || !statusMoves(a.stage, a.status).some((m) => m.to === to),
                onClick: (a: ApplicantRow) => setMove({ id: a.id, name: a.full_name, to, label: statusMoves(a.stage, a.status).find((m) => m.to === to)?.label ?? pretty(to), danger: to === 'REJECTED' || to === 'WITHDRAWN' }),
              })),
            ]} />
        </Async>
      </Card>
      <BulkDialog action={bulk} ids={sel} onClose={() => setBulk(null)} onDone={finish} />
      <StatusDialog target={move} onClose={() => setMove(null)} onDone={() => { setMove(null); list.reload(); }} />
    </div>
  );
}
