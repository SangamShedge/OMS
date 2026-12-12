import { useMemo, useState } from 'react';
import { Check, Clock3, Inbox, Users, X } from 'lucide-react';
import { Async, EmptyState } from '../../components/EmptyState';
import { Avatar } from '../../components/Avatar';
import { TextField } from '../../components/Field';
import { Modal } from '../../components/Modal';
import { Banner, Card, PageHeader } from '../../components/Page';
import { Tabs } from '../../components/Tabs';
import { Glance, GlanceRow } from '../../components/Detail';
import { useToast } from '../../components/Toast';
import { useAuth } from '../../core/auth';
import { fmtDateTime } from '../../core/format';
import { explain } from '../../core/helpers';
import { useApi } from '../../core/useApi';
import type { TeamItem, TeamModule } from '../../models/approvals';
import * as svc from '../../services/approvals';
import { refreshTeamCount } from './teamCount';
import './team.css';

const TONE: Record<TeamModule, string> = {
  LEAVE: 'teal', ATTENDANCE_REQUEST: 'green', SHIFT_SWAP: 'blue', COMP_OFF: 'violet',
  OPTIONAL_HOLIDAY: 'amber', GATEPASS: 'amber', WORKLOG: 'violet', EXIT: 'rose',
};

/**
 * Team approvals (batch 32): every FIRST-step request from my team in one place.
 * Reporting managers use it without an access role; role holders see what their role covers.
 * Second steps (HR / finance) stay in the Approvals inbox.
 */
export default function TeamApprovals() {
  const toast = useToast();
  const { profile } = useAuth();
  const rm = profile?.reporting_manager;
  const [tab, setTab] = useState('all');
  const [busy, setBusy] = useState<string | null>(null);
  const [reject, setReject] = useState<TeamItem | null>(null);
  const [note, setNote] = useState('');
  const [err, setErr] = useState('');
  const q = useApi(() => svc.teamPending(), []);
  const items = q.data ?? [];
  const counts = (q.raw?.counts ?? {}) as Partial<Record<TeamModule, number>>;
  const labels = useMemo(() => Object.fromEntries(items.map((i) => [i.module, i.label])) as Record<string, string>, [items]);
  const tabs = [{ id: 'all', label: `All (${items.length})` },
    ...Object.entries(counts).filter(([, n]) => (n ?? 0) > 0).map(([m, n]) => ({ id: m, label: `${labels[m] ?? m} (${n})` }))];
  const shown = tab === 'all' ? items : items.filter((i) => i.module === tab);
  const people = new Set(items.map((i) => i.employee.id)).size;
  const oldest = items[0]?.submitted_at;

  async function decide(item: TeamItem, approve: boolean, text = '') {
    const key = `${item.module}-${item.id}`;
    setBusy(key); setErr('');
    const r = await svc.teamDecide(item, approve, text);
    setBusy(null);
    if (!r.ok) { if (approve) toast.err(explain(r)); else setErr(explain(r)); return false; }
    toast.result(r); q.reload(); refreshTeamCount();
    return true;
  }

  return <div className="page stack">
    <PageHeader title="Team approvals" subtitle="Requests from your team waiting for the first approval. Anything that needs a second approver moves on to HR after you." />
    {rm?.is_reporting_manager && !profile?.access_role && !profile?.is_org_owner &&
      <Banner kind="info">You see these because {rm.direct_reports === 1 ? 'one person reports' : `${rm.direct_reports} people report`} to you{rm.reach === 'ALL_LEVELS' ? ' (and everyone below them)' : ''}.</Banner>}
    <Async loading={q.loading && !q.data} error={q.error} hasData={!!q.data} onRetry={q.retry}>
      <GlanceRow>
        <Glance icon={<Inbox size={18} />} tone="amber" label="Waiting for you" value={items.length} />
        <Glance icon={<Users size={18} />} tone="blue" label="People" value={people} hint={rm?.team_size ? `Team of ${rm.team_size}` : undefined} />
        <Glance icon={<Clock3 size={18} />} tone="rose" label="Oldest request" value={oldest ? fmtDateTime(oldest) : '—'} />
      </GlanceRow>
      {items.length > 0 && <Tabs tabs={tabs} active={tab} onChange={setTab} />}
      {shown.length === 0 ? <Card><EmptyState title="All caught up" hint="Nothing from your team is waiting for you right now." /></Card> : (
        <div className="team-list">
          {shown.map((i) => {
            const key = `${i.module}-${i.id}`;
            return <div key={key} className={`card team-item tone-${TONE[i.module]}`}>
              <Avatar name={i.employee.name} size={42} />
              <div className="team-item-body">
                <div className="team-item-top"><b>{i.employee.name}</b><span className="tag-code">{i.employee.employee_code}</span><span className="team-chip">{i.label}</span></div>
                <div className="team-item-sum">{i.summary}</div>
                {i.submitted_at && <div className="small muted">Asked {fmtDateTime(i.submitted_at)}</div>}
              </div>
              <div className="team-item-actions">
                <button className="btn" disabled={busy === key} onClick={() => { setReject(i); setNote(''); setErr(''); }}><X size={16} /> Reject</button>
                <button className="btn btn-primary" disabled={busy === key} onClick={() => void decide(i, true)}><Check size={16} /> {busy === key ? 'Saving…' : 'Approve'}</button>
              </div>
            </div>;
          })}
        </div>)}
    </Async>
    <Modal open={!!reject} title="Reject request" onClose={() => setReject(null)} width={480}
      footer={<><button className="btn" onClick={() => setReject(null)}>Cancel</button>
        <button className="btn btn-danger" disabled={!!busy} onClick={async () => { if (reject && await decide(reject, false, note.trim())) setReject(null); }}>Reject</button></>}>
      {reject && <div className="stack-sm">
        <p><b>{reject.employee.name}</b>: {reject.summary}</p>
        <TextField label="Reason" multiline rows={3} value={note} onChange={setNote} hint="The employee sees this reason." />
        {err && <div className="err" role="alert">{err}</div>}
      </div>}
    </Modal>
  </div>;
}
