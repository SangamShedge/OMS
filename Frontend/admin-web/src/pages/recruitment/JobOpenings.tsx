import { useEffect, useState } from 'react';
import { Copy, Eye, Plus, RefreshCw } from 'lucide-react';
import { PageHeader, Card, Banner } from '../../components/Page';
import { Async } from '../../components/EmptyState';
import { ToneBadge } from '../../components/Badge';
import { Modal } from '../../components/Modal';
import { SelectField, TextField, Toggle } from '../../components/Field';
import { useToast } from '../../components/Toast';
import { useApi } from '../../core/useApi';
import { post } from '../../core/http';
import { EP } from '../../config/api';

type AnyObj = Record<string, any>;

export default function JobOpenings() {
  const toast = useToast();
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const list = useApi(() => post<AnyObj>(EP.recOpeningsList, { ...(status ? { status } : {}), ...(search.trim() ? { search: search.trim() } : {}) }), [status, search]);
  const [edit, setEdit] = useState<AnyObj | 'new' | null>(null);
  const [detail, setDetail] = useState<AnyObj | null>(null);
  const [busy, setBusy] = useState(false);

  const rows: AnyObj[] = Array.isArray(list.data?.rows) ? list.data!.rows : Array.isArray(list.data) ? list.data! : [];

  const copy = (text?: string) => {
    if (!text) return;
    void navigator.clipboard.writeText(text).then(() => toast.ok('Link copied.'));
  };

  async function changeStatus(id: number, next: string) {
    setBusy(true);
    const r = await post(EP.recOpeningsStatus, { opening_id: id, status: next });
    setBusy(false); toast.result(r);
    if (r.ok) list.reload();
  }

  async function regenLink(id: number) {
    setBusy(true);
    const r = await post(EP.recOpeningsLink, { opening_id: id, regenerate: true });
    setBusy(false); toast.result(r);
    if (r.ok) list.reload();
  }

  async function openDetail(id: number) {
    const r = await post<AnyObj>(EP.recOpeningsDetail, { opening_id: id });
    if (r.ok && r.data) setDetail(r.data);
  }

  return (
    <div className="page stack">
      <PageHeader
        title="Job openings"
        subtitle="Publish job openings, share application links, and manage your public careers page."
        actions={<button className="btn btn-primary" onClick={() => setEdit('new')}><Plus size={16} /> New opening</button>}
      />
      <CareersCard />
      <Card>
        <div className="form-2" style={{ marginBottom: 12 }}>
          <TextField label="Search" value={search} onChange={setSearch} placeholder="Search title" />
          <SelectField label="Status" value={status} onChange={setStatus} placeholder="All statuses"
            options={[{ value: 'DRAFT', label: 'Draft' }, { value: 'OPEN', label: 'Open' }, { value: 'CLOSED', label: 'Closed' }]} />
        </div>
        <Async loading={list.loading} error={list.error} hasData={!!list.data} onRetry={list.retry}>
          {rows.length === 0 ? <div className="muted small">No job openings yet.</div> : (
            <div className="table-wrap"><table className="table">
              <thead><tr><th>Role</th><th>Type / Mode</th><th>Status</th><th>Applications</th><th /></tr></thead>
              <tbody>{rows.map((o) => (
                <tr key={o.id}>
                  <td><b>{o.title}</b>{o.location && <div className="small muted">{o.location}</div>}
                    {o.accepting === false && o.not_accepting_reason && <div className="small" style={{ color: 'var(--warn, #d97706)' }}>{o.not_accepting_reason}</div>}
                  </td>
                  <td className="small">{o.job_type} · {o.work_mode}</td>
                  <td><ToneBadge tone={o.status === 'OPEN' ? 'good' : o.status === 'DRAFT' ? 'info' : 'neutral'}>{o.status}</ToneBadge></td>
                  <td>{o.applications_count ?? o.applicants ?? 0}</td>
                  <td><div className="row-actions" style={{ justifyContent: 'flex-end' }}>
                    {o.link && <button className="btn btn-sm" onClick={() => copy(o.link)}><Copy size={14} /> Copy</button>}
                    <button className="btn btn-sm" disabled={busy} onClick={() => void regenLink(o.id)}><RefreshCw size={14} /></button>
                    <button className="btn btn-sm" onClick={() => void openDetail(o.id)}><Eye size={14} /> View</button>
                    <button className="btn btn-sm" onClick={() => setEdit(o)}>Edit</button>
                    {o.status !== 'OPEN'
                      ? <button className="btn btn-sm btn-primary" disabled={busy} onClick={() => void changeStatus(o.id, 'OPEN')}>Open</button>
                      : <button className="btn btn-sm" disabled={busy} onClick={() => void changeStatus(o.id, 'CLOSED')}>Close</button>}
                  </div></td>
                </tr>
              ))}</tbody>
            </table></div>
          )}
        </Async>
      </Card>
      <OpeningModal value={edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); list.reload(); }} />
      {detail && (
        <Modal open title={detail.title || 'Opening details'} onClose={() => setDetail(null)} width={560}>
          <div className="stack-sm">
            {detail.link && <Banner kind="info">Link: <a href={detail.link} target="_blank" rel="noreferrer">{detail.link}</a></Banner>}
            {detail.by_stage && <div><b>By stage:</b> <span className="small muted">{Object.entries(detail.by_stage).map(([k, v]) => `${k}: ${v}`).join(' · ')}</span></div>}
            {detail.by_source && <div><b>By source:</b> <span className="small muted">{Object.entries(detail.by_source).map(([k, v]) => `${k}: ${v}`).join(' · ')}</span></div>}
          </div>
        </Modal>
      )}
    </div>
  );
}

function CareersCard() {
  const toast = useToast();
  const s = useApi(() => post<AnyObj>(EP.recCareersSettings, {}), []);
  const [enabled, setEnabled] = useState(false);
  const [slug, setSlug] = useState('');
  const [intro, setIntro] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!s.data) return;
    setEnabled(Boolean(s.data.enabled));
    setSlug(String(s.data.slug ?? ''));
    setIntro(String(s.data.intro ?? ''));
  }, [s.data]);

  async function save() {
    setBusy(true);
    const r = await post(EP.recCareersSettings, { enabled, slug: slug.trim(), intro: intro.trim() });
    setBusy(false); toast.result(r);
    if (r.ok) s.reload();
  }

  return (
    <Card>
      <h3>Public careers page</h3>
      <div className="stack-sm">
        <Toggle label="Enable public careers page" checked={enabled} onChange={setEnabled} />
        <div className="form-2">
          <TextField label="Slug" value={slug} onChange={setSlug} placeholder="my-company" />
          <TextField label="Intro" value={intro} onChange={setIntro} placeholder="Join our team!" />
        </div>
        {s.data?.link && <div className="small muted">URL: <a href={String(s.data.link)} target="_blank" rel="noreferrer">{String(s.data.link)}</a></div>}
        <div><button className="btn btn-sm btn-primary" disabled={busy} onClick={() => void save()}>{busy ? 'Saving…' : 'Save careers page'}</button></div>
      </div>
    </Card>
  );
}

function OpeningModal({ value, onClose, onSaved }: { value: AnyObj | 'new' | null; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const open = value !== null;
  const edit = value && value !== 'new' ? value : null;
  const [title, setTitle] = useState('');
  const [location, setLocation] = useState('');
  const [jobType, setJobType] = useState('FULL_TIME');
  const [workMode, setWorkMode] = useState('OFFICE');
  const [salaryText, setSalaryText] = useState('');
  const [desc, setDesc] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTitle(String(edit?.title ?? ''));
    setLocation(String(edit?.location ?? ''));
    setJobType(String(edit?.job_type ?? 'FULL_TIME'));
    setWorkMode(String(edit?.work_mode ?? 'OFFICE'));
    setSalaryText(String(edit?.salary_text ?? ''));
    setDesc(String(edit?.description ?? ''));
  }, [open, edit]);

  async function save() {
    if (!title.trim()) { toast.err('Title is required.'); return; }
    setBusy(true);
    const r = await post(EP.recOpeningsSave, {
      ...(edit?.id ? { opening_id: edit.id } : {}),
      title: title.trim(), location: location.trim(), job_type: jobType, work_mode: workMode,
      salary_text: salaryText.trim(), description: desc.trim(),
    });
    setBusy(false); toast.result(r);
    if (r.ok) onSaved();
  }

  return (
    <Modal open={open} title={edit ? 'Edit opening' : 'New opening'} onClose={onClose} width={560}
      footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn btn-primary" disabled={busy} onClick={() => void save()}>{busy ? 'Saving…' : 'Save'}</button></>}>
      <div className="form-2">
        <TextField label="Title" required value={title} onChange={setTitle} />
        <TextField label="Location" value={location} onChange={setLocation} />
        <SelectField label="Job type" allowEmpty={false} value={jobType} onChange={setJobType}
          options={['FULL_TIME', 'PART_TIME', 'INTERNSHIP', 'CONTRACT'].map((v) => ({ value: v, label: v.replace('_', ' ') }))} />
        <SelectField label="Work mode" allowEmpty={false} value={workMode} onChange={setWorkMode}
          options={['OFFICE', 'HYBRID', 'REMOTE'].map((v) => ({ value: v, label: v }))} />
        <TextField label="Salary range" value={salaryText} onChange={setSalaryText} placeholder="e.g. 6–10 LPA" />
        <TextField label="Description" multiline rows={3} value={desc} onChange={setDesc} />
      </div>
    </Modal>
  );
}
