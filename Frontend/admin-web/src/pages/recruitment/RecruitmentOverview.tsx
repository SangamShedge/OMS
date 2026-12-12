import { Link, useNavigate } from 'react-router-dom';
import { Briefcase, FileSignature, ClipboardCheck, UserPlus, UserCheck, Users } from 'lucide-react';
import { PageHeader, Card, Banner } from '../../components/Page';
import { Async } from '../../components/EmptyState';
import { DataTable } from '../../components/DataTable';
import { StatCard } from '../../components/Charts';
import { StatusBadge } from '../../components/Badge';
import { Guide } from '../../components/Guide';
import { useAuth } from '../../core/auth';
import { useApi } from '../../core/useApi';
import { encodeId } from '../../core/idcode';
import { fmtDate } from '../../core/format';
import * as svc from '../../services/recruitment';
import type { ApplicantSummary } from '../../models/recruitment';
import { STAGE_TEXT, position } from './recruitLabels';
import './recruitment.css';

/** Recruitment → Overview: where every applicant is, and who is waiting for you. Numbers come from applicant/list (its summary). */
export default function RecruitmentOverview() {
  const nav = useNavigate();
  const { can } = useAuth();
  const list = useApi(() => svc.applicantList({}), []);
  const s = (list.raw.summary ?? null) as ApplicantSummary | null;
  const by = (k: keyof ApplicantSummary['by_stage']) => s?.by_stage?.[k] ?? 0;
  const st = (k: keyof ApplicantSummary['by_status']) => s?.by_status?.[k] ?? 0;
  const waiting = (list.data ?? []).filter((a) => a.stage !== 'COMPLETED' && a.stage !== 'CLOSED').slice(0, 8);
  const go = (q: string) => nav(`/recruitment/applicants?${q}`);
  return (
    <div className="page recruit-page">
      <PageHeader title="Recruitment" subtitle="From applicant to employee."
        actions={can('applicant.create') ? <button className="btn btn-primary" onClick={() => nav('/recruitment/applicants/new')}><UserPlus size={16} /> Add applicant</button> : undefined} />
      <Async loading={list.loading} error={list.error} hasData={!!list.data} onRetry={list.retry}>
        <div className="stack">
          {by('VERIFICATION') + by('ONBOARDING') > 0 && (
            <Banner kind="info"><b>{by('VERIFICATION')} in verification and {by('ONBOARDING')} in onboarding</b> are waiting for HR. <Link to="/recruitment/applicants?stage=VERIFICATION">Open verification</Link></Banner>
          )}
          <div className="grid-cards">
            <StatCard icon={Users} label="Applicants (in progress)" value={by('APPLICANT')} onClick={() => go('stage=APPLICANT')} />
            <StatCard icon={ClipboardCheck} label="In verification" value={by('VERIFICATION')} tone="warn" onClick={() => go('stage=VERIFICATION')} />
            <StatCard icon={FileSignature} label="In onboarding" value={by('ONBOARDING')} tone="info" onClick={() => go('stage=ONBOARDING')} />
            <StatCard icon={UserCheck} label="Joined" value={by('COMPLETED')} tone="ok" onClick={() => go('stage=COMPLETED')} />
            <StatCard icon={Briefcase} label="Shortlisted" value={st('SHORTLISTED')} onClick={() => go('status=SHORTLISTED')} />
            <StatCard icon={Briefcase} label="Closed (rejected / withdrawn)" value={by('CLOSED')} tone="danger" onClick={() => go('stage=CLOSED')} />
          </div>
          <Card flush>
            <div className="row-between" style={{ padding: '12px 16px' }}><h3>Waiting for action</h3><Link to="/recruitment/applicants">All applicants</Link></div>
            <DataTable rows={waiting} rowKey={(a) => a.id} onRowClick={(a) => nav(`/recruitment/applicants/${encodeId(a.id)}`)} emptyTitle="Nobody is waiting" emptyHint="Applicants in progress appear here."
              columns={[
                { header: 'Applicant', render: (a) => <div><b>{a.full_name}</b><div className="small muted">{a.applicant_code}</div></div> },
                { header: 'Position', render: (a) => position(a), hideOnMobile: true },
                { header: 'Applied', render: (a) => fmtDate(a.applied_on), hideOnMobile: true },
                { header: 'Stage', render: (a) => <StatusBadge status={a.stage} label={STAGE_TEXT[a.stage]} /> },
                { header: 'Status', render: (a) => <StatusBadge status={a.status} /> },
              ]} />
          </Card>
          <Guide title="How hiring works here">
            <ol>
              <li><b>Applicant</b>: add the person, record interviews, then shortlist and <b>select</b>.</li>
              <li><b>Verification</b>: tick the document checks, create an offer, send it, and record the answer. The candidate can answer from the email link.</li>
              <li><b>Onboarding</b>: confirm joining date and details, then <b>Confirm joining</b>. This creates the employee, their salary, login and leave balances in one step.</li>
            </ol>
          </Guide>
        </div>
      </Async>
    </div>
  );
}
