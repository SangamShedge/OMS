import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Megaphone, Pencil, Pin, Plus, Power } from 'lucide-react';
import { PageHeader, Card, Banner } from '../../components/Page';
import { Async, EmptyState } from '../../components/EmptyState';
import { FilterBar, FilterSelect, SearchBox } from '../../components/FilterBar';
import { ToneBadge } from '../../components/Badge';
import { Modal } from '../../components/Modal';
import { TextField, SelectField, Toggle } from '../../components/Field';
import { DocsEdit } from '../../components/DocsEdit';
import { FileLink } from '../../components/FileLink';
import { useToast } from '../../components/Toast';
import { useConfirm } from '../../components/ConfirmDialog';
import { useAuth } from '../../core/auth';
import { useApi } from '../../core/useApi';
import { decodeId } from '../../core/idcode';
import { fieldErrors } from '../../core/helpers';
import { fmtDateTime } from '../../core/format';
import type { FieldErrors } from '../../models/common';
import type { Announcement } from '../../models/communications';
import * as svc from '../../services/communications';
import { CapNote } from '../../components/CapNote';

const PRI = ['NORMAL', 'HIGH', 'URGENT'];
const tone = (p: string) => (p === 'URGENT' ? 'bad' : p === 'HIGH' ? 'pending' : 'neutral') as 'bad' | 'pending' | 'neutral';
const blank = { title: '', description: '', priority: 'NORMAL', is_pinned: false, expires_at: '' };

/**
 * Announcements. Everyone reads the current ones; people with “announcement.manage” can also post, edit and remove them.
 * `?focus=<id>` (from a notification) scrolls to that announcement.
 */
export default function Announcements() {
  const toast = useToast(); const confirm = useConfirm(); const { can } = useAuth();
  const [sp, setSp] = useSearchParams();
  const manage = can('announcement.manage');
  const [search, setSearch] = useState(''); const [pri, setPri] = useState(''); const [state, setState] = useState('true');
  const list = useApi(() => (manage ? svc.annList({ search, priority: pri || undefined, is_active: state === '' ? undefined : state === 'true' }) : svc.annMy(pri || undefined)), [manage, search, pri, state]);
  const rows = list.data ?? [];

  const [edit, setEdit] = useState<Announcement | 'new' | null>(null);
  const [f, setF] = useState(blank); const [errs, setErrs] = useState<FieldErrors>({}); const [busy, setBusy] = useState(false);
  const [files, setFiles] = useState<File[]>([]); const [removed, setRemoved] = useState<number[]>([]);
  const set = <K extends keyof typeof blank>(k: K) => (v: (typeof blank)[K]) => setF((p) => ({ ...p, [k]: v }));

  const focus = decodeId(sp.get('focus') ?? undefined);
  useEffect(() => {
    if (!focus || !list.data) return;
    const el = document.getElementById(`ann-${focus}`);
    if (el) { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); el.classList.add('flash'); window.setTimeout(() => el.classList.remove('flash'), 2500); }
    else toast.err('That announcement is no longer available.');
    const n = new URLSearchParams(sp); n.delete('focus'); setSp(n, { replace: true });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus, list.data]);

  function open(a: Announcement | 'new') {
    setErrs({}); setFiles([]); setRemoved([]); setEdit(a);
    setF(a === 'new' ? blank : { title: a.title, description: a.description, priority: a.priority, is_pinned: a.is_pinned, expires_at: a.expires_at ? a.expires_at.slice(0, 16) : '' });
  }
  async function save() {
    const e: FieldErrors = {};
    if (!f.title.trim()) e.title = 'Write a title.';
    if (!f.description.trim()) e.description = 'Write the message.';
    setErrs(e); if (Object.keys(e).length) return;
    const body: Record<string, unknown> = { title: f.title.trim(), description: f.description.trim(), priority: f.priority, is_pinned: f.is_pinned, ...(f.expires_at ? { expires_at: f.expires_at } : edit !== 'new' ? { expires_at: '' } : {}) };
    setBusy(true);
    const r = edit === 'new' ? await svc.annCreate(body, files) : await svc.annUpdate((edit as Announcement).id, { ...body, ...(removed.length ? { remove_attachment_ids: removed } : {}) }, files);
    setBusy(false);
    if (!r.ok) { setErrs(fieldErrors(r)); toast.result(r); return; }
    toast.result(r); setEdit(null); list.reload();
  }
  async function remove(a: Announcement) {
    if (!(await confirm({ title: 'Remove announcement', message: `Remove “${a.title}”? Employees will no longer see it.`, confirmText: 'Remove', danger: true }))) return;
    const r = await svc.annDeactivate(a.id); toast.result(r); if (r.ok) list.reload();
  }

  return (
    <div className="page">
      <PageHeader title="Announcements" subtitle={manage ? 'Post news for everyone. Employees get a notification.' : 'News from the company.'}
        actions={manage ? <button className="btn btn-primary" onClick={() => open('new')}><Plus size={16} /> New announcement</button> : undefined} />
      <Card flush>
        <FilterBar>
          {manage && <SearchBox onSearch={setSearch} placeholder="Search title or text" />}
          <FilterSelect value={pri} onChange={setPri} placeholder="Any priority" options={PRI.map((p) => ({ value: p, label: p.charAt(0) + p.slice(1).toLowerCase() }))} />
          {manage && <FilterSelect value={state} onChange={setState} placeholder="Active and removed" options={[{ value: 'true', label: 'Active only' }, { value: 'false', label: 'Removed only' }]} />}
        </FilterBar>
      </Card>
      <Async loading={list.loading} error={list.error} hasData={!!list.data} onRetry={list.retry}><CapNote raw={list.raw} what="announcements" />
        {rows.length === 0 ? <Card><EmptyState title="No announcements" hint={manage ? 'Post the first one.' : 'Nothing new right now.'} icon={<Megaphone size={28} />} /></Card> : (
          <div className="stack">{rows.map((a) => (
            <Card key={a.id} className="ann-card"><div id={`ann-${a.id}`}>
              <div className="row-between">
                <div className="row-actions">{a.is_pinned && <Pin size={15} />}<h3 style={{ margin: 0 }}>{a.title}</h3>{a.priority !== 'NORMAL' && <ToneBadge tone={tone(a.priority)}>{a.priority === 'URGENT' ? 'Urgent' : 'High'}</ToneBadge>}{!a.is_active && <ToneBadge tone="neutral">Removed</ToneBadge>}</div>
                {manage && a.is_active && <div className="row-actions"><button className="icon-btn" aria-label="Edit" onClick={() => open(a)}><Pencil size={16} /></button><button className="icon-btn danger" aria-label="Remove" onClick={() => remove(a)}><Power size={16} /></button></div>}
              </div>
              <p style={{ whiteSpace: 'pre-wrap' }}>{a.description}</p>
              {a.attachments.length > 0 && <div>{a.attachments.map((x) => <div key={x.id}><FileLink file={x.file}>{x.title}</FileLink></div>)}</div>}
              <div className="small muted">{a.created_by_details?.name ?? ''} · {fmtDateTime(a.created_at)}{a.expires_at ? ` · shown until ${fmtDateTime(a.expires_at)}` : ''}</div>
            </div></Card>))}</div>)}
      </Async>

      <Modal guard open={edit !== null} title={edit === 'new' ? 'New announcement' : 'Edit announcement'} onClose={() => setEdit(null)} width={640}
        footer={<><button className="btn" onClick={() => setEdit(null)}>Cancel</button><button className="btn btn-primary" disabled={busy} onClick={save}>{busy ? 'Saving…' : edit === 'new' ? 'Post' : 'Save'}</button></>}>
        <div className="stack-sm">
          <TextField label="Title" required value={f.title} onChange={set('title')} error={errs.title} maxLength={200} />
          <TextField label="Message" required multiline rows={5} value={f.description} onChange={set('description')} error={errs.description} />
          <div className="form-2">
            <SelectField label="Priority" allowEmpty={false} value={f.priority} onChange={set('priority')} options={PRI.map((p) => ({ value: p, label: p.charAt(0) + p.slice(1).toLowerCase() }))} error={errs.priority} />
            <TextField label="Show until (optional)" type="datetime-local" value={f.expires_at} onChange={set('expires_at')} error={errs.expires_at} hint="After this time it is hidden automatically." />
          </div>
          <Toggle label="Pin to the top" checked={f.is_pinned} onChange={set('is_pinned')} />
          <DocsEdit label="Attachments" existing={edit && edit !== 'new' ? edit.attachments.map((x) => ({ id: x.id, title: x.title, file: x.file })) : []} removed={removed} onRemoved={setRemoved} files={files} onFiles={setFiles} />
          {edit === 'new' && <Banner kind="info">Posting sends a notification to everyone in the company.</Banner>}
        </div>
      </Modal>
    </div>
  );
}
