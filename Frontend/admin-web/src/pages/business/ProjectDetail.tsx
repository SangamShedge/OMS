import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { Briefcase, ExternalLink, FileDown, FileText, FolderKanban } from 'lucide-react';
import { BackLink } from '../../components/Page';
import { DetailHero, InfoSection } from '../../components/Detail';
import { Async } from '../../components/EmptyState';
import { Tabs } from '../../components/Tabs';
import { StatusBadge } from '../../components/Badge';
import { FileLink } from '../../components/FileLink';
import { useToast } from '../../components/Toast';
import { useAuth } from '../../core/auth';
import { useApi } from '../../core/useApi';
import { decodeId } from '../../core/idcode';
import { fmtDate, fmtInr } from '../../core/format';
import * as svc from '../../services/business';
import { TeamPanel } from './TeamPanel';
import { TasksPanel } from './TasksPanel';
import { PaymentsView, downloadInvoice } from './PaymentsView';
import { ProjectChatWorkspace } from './ProjectChat';
import { pretty } from './labels';

const BAD = { ok: false as const, status: 0, message: 'This project link is not valid.', data: null, errors: {}, raw: {} };

/** One project: overview, team, tasks, payments and chat. Tabs appear only for what the user may use. */
export default function ProjectDetail() {
  const { id } = useParams(); const pid = decodeId(id);
  const toast = useToast(); const { can } = useAuth();
  const q = useApi(() => (pid ? svc.projectDetail(pid) : Promise.resolve(BAD)), [pid]);
  const [tab, setTab] = useState('overview');
  const [chatOpen, setChatOpen] = useState(false);
  const selectTab = (next: string) => next === 'chat' ? setChatOpen(true) : setTab(next);
  const p = q.data;
  const tabs = [
    { id: 'overview', label: 'Overview' }, { id: 'team', label: 'Team' }, { id: 'tasks', label: 'Tasks' },
    ...(can('payment.manage') ? [{ id: 'payments', label: 'Payments' }] : []), { id: 'chat', label: 'Chat' },
  ];
  if (chatOpen && p) {
    return <ProjectChatWorkspace key={p.id} initialProject={{ value: String(p.id), label: p.project_name }}
      onClose={() => setChatOpen(false)} />;
  }
  return (
    <div className="page">
      <BackLink to="/projects">Back to projects</BackLink>
      <Async loading={q.loading} error={q.error} hasData={!!p} onRetry={q.retry}>
        {p && <div className="detail-layout">
          <DetailHero icon={<FolderKanban size={26} />} tone="violet" title={p.project_name} subtitle={p.client_name}
            tags={<><StatusBadge status={p.status.toUpperCase()} label={pretty(p.status)} /><span className="tag-code">{pretty(p.priority)} priority</span></>}
            actions={can('payment.manage') ? <button className="btn" onClick={() => downloadInvoice(p.id, toast)}><FileDown size={16} /> Invoice PDF</button> : undefined}
            facts={[['Project head', p.project_head?.name ?? 'Not assigned'], ['Start', fmtDate(p.start_date)], ['Deadline', fmtDate(p.deadline)], ['End', fmtDate(p.end_date)], ['Value', fmtInr(p.total_cost)]]} />
          <Tabs tabs={tabs} active={tab} onChange={selectTab} />
          <div className="tab-panel" key={tab}>
            {tab === 'overview' && <div className="detail-split">
              <InfoSection icon={<Briefcase size={16} />} title="Details" rows={[
                ['Client', p.client_name], ['Type', p.project_type || '—'],
                ['Project head', p.project_head ? `${p.project_head.name} (${p.project_head.project_role})` : <span className="muted">Not assigned. Add a team member, then “Make project head”.</span>, true],
                ['Start', fmtDate(p.start_date)], ['End', fmtDate(p.end_date)], ['Deadline', fmtDate(p.deadline)], ['Value', fmtInr(p.total_cost)],
                ['Live link', p.live_url ? <a href={p.live_url} target="_blank" rel="noopener noreferrer">{p.live_url} <ExternalLink size={13} /></a> : '—', true],
              ]} />
              <InfoSection icon={<FileText size={16} />} title="Description and files">
                <p style={{ whiteSpace: 'pre-wrap' }}>{p.description || <span className="muted">No description.</span>}</p>
                {(p.documents ?? []).length > 0 && <ul className="plain-list" style={{ marginTop: 10 }}>{(p.documents ?? []).map((d) => <li key={d.id}><FileLink file={d.file}>{d.title}</FileLink></li>)}</ul>}
              </InfoSection>
            </div>}
            {tab === 'team' && <TeamPanel projectId={p.id} onChanged={q.reload} />}
            {tab === 'tasks' && <TasksPanel projectId={p.id} />}
            {tab === 'payments' && <PaymentsView projectId={p.id} totalCost={p.total_cost} />}
          </div>
        </div>}
      </Async>
    </div>
  );
}
