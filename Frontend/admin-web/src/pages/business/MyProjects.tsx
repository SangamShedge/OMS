import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ExternalLink } from 'lucide-react';
import { Card, PageHeader, BackLink, KeyValues } from '../../components/Page';
import { Async } from '../../components/EmptyState';
import { DataTable } from '../../components/DataTable';
import { Tabs } from '../../components/Tabs';
import { StatusBadge } from '../../components/Badge';
import { FileLink } from '../../components/FileLink';
import { useApi } from '../../core/useApi';
import { decodeId, encodeId } from '../../core/idcode';
import { fmtDate } from '../../core/format';
import * as svc from '../../services/business';
import { MyTasks } from './MyTasks';
import { ProjectChatWorkspace } from './ProjectChat';
import { pretty } from './labels';

/** /projects for people without project.manage: only the projects they are on. */
export function MyProjectsList() {
  const nav = useNavigate();
  const q = useApi(() => svc.myProjects(false), []);
  return (
    <div className="page">
      <PageHeader title="My projects" subtitle="Projects you are part of. Click one to see the team, your tasks and the chat." />
      <Card flush>
        <Async loading={q.loading} error={q.error} hasData={!!q.data} onRetry={q.retry}>
          <DataTable rows={q.data?.projects ?? []} rowKey={(a) => a.project_id} onRowClick={(a) => nav(`/projects/${encodeId(a.project_id)}`)}
            emptyTitle="You are not on any project yet" emptyHint="When you are added to a project team it will show here."
            columns={[
              { header: 'Project', render: (a) => <b>{a.project_name}</b> },
              { header: 'My role', render: (a) => a.project_role || '—' },
              { header: '', render: (a) => a.is_project_head ? <StatusBadge status="INFO" label="Project head" /> : null },
            ]} />
        </Async>
      </Card>
    </div>
  );
}

const BAD = { ok: false as const, status: 0, message: 'This project link is not valid.', data: null, errors: {}, raw: {} };

/** /projects/:id for people without project.manage: read-only overview and team, their own tasks, and the chat. */
export function MyProjectView() {
  const { id } = useParams(); const pid = decodeId(id);
  const q = useApi(() => (pid ? svc.myProjectDetail(pid) : Promise.resolve(BAD)), [pid]);
  const [tab, setTab] = useState('overview');
  const [chatOpen, setChatOpen] = useState(false);
  const selectTab = (next: string) => next === 'chat' ? setChatOpen(true) : setTab(next);
  const p = q.data;
  if (chatOpen && p) {
    return <ProjectChatWorkspace key={p.id} initialProject={{ value: String(p.id), label: p.project_name }}
      onClose={() => setChatOpen(false)} />;
  }
  return (
    <div className="page">
      <BackLink to="/projects">Back to my projects</BackLink>
      <Async loading={q.loading} error={q.error} hasData={!!p} onRetry={q.retry}>
        {p && <div className="stack">
          <PageHeader title={p.project_name} subtitle={<span className="row-actions"><span>{p.client_name}</span>{p.status && <StatusBadge status={p.status.toUpperCase()} label={pretty(p.status)} />}{p.my_role && <span className="muted">You: {p.my_role.project_role}{p.my_role.is_project_head ? ' (head)' : ''}</span>}</span>} />
          <Tabs tabs={[{ id: 'overview', label: 'Overview' }, { id: 'team', label: 'Team' }, { id: 'tasks', label: 'My tasks' }, { id: 'chat', label: 'Chat' }]} active={tab} onChange={selectTab} />
          <div className="tab-panel" key={tab}>
            {tab === 'overview' && <div className="two">
              <Card><h3>Details</h3><KeyValues rows={[
                ['Type', p.project_type || '—'], ['Project head', p.project_head ? `${p.project_head.name} (${p.project_head.project_role})` : '—'],
                ['Start', fmtDate(p.start_date)], ['End', fmtDate(p.end_date)], ['Deadline', fmtDate(p.deadline)], ['Priority', p.priority ? pretty(p.priority) : '—'],
                ['Live link', p.live_url ? <a href={p.live_url} target="_blank" rel="noopener noreferrer">{p.live_url} <ExternalLink size={13} /></a> : '—'],
              ]} /></Card>
              <Card><h3>Description and files</h3><p style={{ whiteSpace: 'pre-wrap' }}>{p.description || <span className="muted">No description.</span>}</p>
                {(p.documents ?? []).map((d) => <div key={d.id}><FileLink file={d.file}>{d.title}</FileLink></div>)}</Card>
            </div>}
            {tab === 'team' && <Card flush><DataTable rows={p.team} rowKey={(m) => m.allocation_id}
              columns={[
                { header: 'Name', render: (m) => <div><b>{m.name}</b><div className="small muted">{m.employee_code}</div></div> },
                { header: 'Designation', render: (m) => m.designation || '—', hideOnMobile: true },
                { header: 'Project role', render: (m) => m.project_role || '—' },
                { header: '', render: (m) => m.is_project_head ? <StatusBadge status="INFO" label="Head" /> : null },
              ]} /></Card>}
            {tab === 'tasks' && <MyTasks projectId={p.id} />}
          </div>
        </div>}
      </Async>
    </div>
  );
}
