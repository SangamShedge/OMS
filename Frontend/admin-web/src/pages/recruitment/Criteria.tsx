import { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Pencil, Plus, Power } from 'lucide-react';
import { ActiveBadge } from '../../components/Badge';
import { DataTable } from '../../components/DataTable';
import { Async } from '../../components/EmptyState';
import { TextField, Toggle } from '../../components/Field';
import { useAuth } from '../../core/auth';
import { Modal } from '../../components/Modal';
import { Card, PageHeader } from '../../components/Page';
import { useToast } from '../../components/Toast';
import { useApi } from '../../core/useApi';
import { fieldErrors } from '../../core/helpers';
import type { FieldErrors } from '../../models/common';
import type { Criterion } from '../../models/recruitment';
import * as svc from '../../services/recruitment';

/** Interview criteria: what interviewers rate on every scorecard. */
export default function Criteria() {
  const toast = useToast();
  const q = useApi(() => svc.criteriaList(true), []);
  const [edit, setEdit] = useState<Criterion | 'new' | null>(null);
  const rows = q.data ?? [];
  async function toggle(c: Criterion) { const r = await svc.criteriaSave({ criterion_id: c.id, name: c.name, is_active: !c.is_active }); toast.result(r); if (r.ok) q.reload(); }
  async function move(c: Criterion, d: number) {
    const i = rows.findIndex((x) => x.id === c.id); const o = rows[i + d]; if (!o) return;
    const a = await svc.criteriaSave({ criterion_id: c.id, name: c.name, sort: o.sort });
    const b = await svc.criteriaSave({ criterion_id: o.id, name: o.name, sort: c.sort });
    if (!a.ok || !b.ok) toast.err('Could not reorder.'); q.reload();
  }
  return (
    <div className="recruit-page">
      <PageHeader title="Recruitment settings" subtitle="Candidate emails, and what interviewers rate on each scorecard (for example Communication or Technical skill)."
        actions={<button className="btn btn-primary" onClick={() => setEdit('new')}><Plus size={16} /> Add criterion</button>} />
      <EmailSettingsCard />
      <Card flush>
        <Async loading={q.loading} error={q.error} hasData={!!q.data} onRetry={q.retry}>
          <DataTable rows={rows} rowKey={(c) => c.id} emptyTitle="No criteria yet" emptyHint="Add the things you want every interviewer to rate."
            columns={[{ header: 'Criterion', render: (c) => <><b>{c.name}</b><div className="small muted">{c.description}</div></> }, { header: 'Status', render: (c) => <ActiveBadge active={c.is_active} /> }]}
            actions={[
              { label: 'Edit', icon: <Pencil size={16} />, inline: true, onClick: (c) => setEdit(c) },
              { label: 'Move up', icon: <ArrowUp size={16} />, hidden: (c) => rows[0]?.id === c.id, onClick: (c) => void move(c, -1) },
              { label: 'Move down', icon: <ArrowDown size={16} />, hidden: (c) => rows[rows.length - 1]?.id === c.id, onClick: (c) => void move(c, 1) },
              { label: 'Turn off', icon: <Power size={16} />, danger: true, hidden: (c) => !c.is_active, onClick: (c) => void toggle(c) },
              { label: 'Turn on', icon: <Power size={16} />, hidden: (c) => c.is_active, onClick: (c) => void toggle(c) },
            ]} />
        </Async>
      </Card>
      <CriterionDialog target={edit} onClose={() => setEdit(null)} onDone={q.reload} />
    </div>
  );
}

function CriterionDialog({ target, onClose, onDone }: { target: Criterion | 'new' | null; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [name, setName] = useState(''); const [desc, setDesc] = useState(''); const [errs, setErrs] = useState<FieldErrors>({}); const [busy, setBusy] = useState(false);
  useEffect(() => { if (target) { const c = target === 'new' ? null : target; setName(c?.name ?? ''); setDesc(c?.description ?? ''); setErrs({}); } }, [target]);
  if (!target) return null;
  async function save() {
    if (!name.trim()) { setErrs({ name: 'Enter a name.' }); return; }
    setBusy(true); const r = await svc.criteriaSave({ ...(target !== 'new' ? { criterion_id: (target as Criterion).id } : {}), name: name.trim(), description: desc.trim() }); setBusy(false); toast.result(r);
    if (r.ok) { onDone(); onClose(); } else setErrs(fieldErrors(r));
  }
  return (
    <Modal guard open title={target === 'new' ? 'Add criterion' : 'Edit criterion'} onClose={onClose} width={460} footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn btn-primary" disabled={busy} onClick={() => void save()}>Save</button></>}>
      <div className="stack-sm"><TextField label="Name" value={name} onChange={setName} error={errs.name} required maxLength={100} /><TextField label="What it means (optional)" multiline rows={2} value={desc} onChange={setDesc} error={errs.description} /></div>
    </Modal>
  );
}

/** Batch 62: "Always email rejected candidates". One switch, saved as soon as it is flipped. */
function EmailSettingsCard() {
  const toast = useToast(); const { can } = useAuth();
  const q = useApi(() => svc.recruitmentSettings(), []);
  const [busy, setBusy] = useState(false);
  const [on, setOn] = useState(false);
  useEffect(() => { if (q.data) setOn(!!q.data.always_email_rejected); }, [q.data]);
  async function flip(v: boolean) {
    setOn(v); setBusy(true);
    const r = await svc.recruitmentSettingsSave(v);
    setBusy(false);
    if (!r.ok) { setOn(!v); toast.result(r); return; }
    toast.ok(v ? 'Rejected candidates will always get an email.' : 'Rejection emails follow the tick in each reject dialog.');
  }
  if (!q.data) return null;
  return (
    <Card>
      <h3>Candidate emails</h3>
      <Toggle label="Always email rejected candidates" checked={on} onChange={(v) => void flip(v)} disabled={busy || !can('applicant.update')}
        hint="Saved straight away. Off: the reject dialog's “Email the candidate” tick decides each time." />
    </Card>
  );
}
