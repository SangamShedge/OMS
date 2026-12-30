import { useEffect, useState } from 'react';
import { Async } from '../../components/EmptyState';
import { DataTable } from '../../components/DataTable';
import { TextField, Toggle } from '../../components/Field';
import { Guide } from '../../components/Guide';
import { Modal } from '../../components/Modal';
import { Banner, Card, PageHeader } from '../../components/Page';
import { useConfirm } from '../../components/ConfirmDialog';
import { useToast } from '../../components/Toast';
import { explain } from '../../core/helpers';
import { useApi } from '../../core/useApi';
import { suggestCode } from '../../core/validate';
import * as svc from '../../services/worklog';
import { SaveBar, useUnsaved } from '../../components/SaveBar';

const rules = [
  ['backdate_days', 'Backdate limit (days)', 0, 90],
  ['max_attachments', 'Attachments per entry', 0, 10],
  ['max_file_mb', 'Maximum file size (MB)', 1, 25],
] as const;
const requirements = [
  ['requires_attachment', 'Require attachment'],
  ['requires_location', 'Require location'],
  ['requires_project', 'Require project'],
] as const;
const blank = { name: '', description: '', requires_attachment: false, requires_location: false, requires_project: false };

export default function WorklogSettings() {
  const toast = useToast();
  const confirm = useConfirm();
  const settings = useApi(() => svc.worklogSettings());
  const categories = useApi(svc.workCategories);
  const [editor, setEditor] = useState<svc.WorkCategory | 'new' | null>(null);
  const [changing, setChanging] = useState<number | null>(null);

  async function toggleCategory(category: svc.WorkCategory) {
    if (changing !== null) return;
    if (category.is_active && !await confirm({
      title: 'Deactivate category', message: `Deactivate ${category.name}? Existing entries retain this category.`, confirmText: 'Deactivate', danger: true,
    })) return;
    setChanging(category.id);
    const result = await (category.is_active ? svc.deactivateWorkCategory(category.id) : svc.updateWorkCategory(category.id, { is_active: true }));
    setChanging(null);
    toast.result(result);
    if (result.ok) void categories.retry();
  }
  return <div className="page stack">
    <PageHeader title="Work diary settings" subtitle="Manage entry limits, review rules and work categories." />
    <Guide title="How Work Diary settings work">
      Entry rules control how far back employees can log work, whether they can log work on off days, and how many files they can attach.
      Use categories to group entries and decide when employees must provide an attachment, location, or project.
      Enable project-head verification if project heads should be able to verify entries for their projects.
    </Guide>
    <Async loading={settings.loading} error={settings.error} hasData={!!settings.data} onRetry={settings.retry}>
      {settings.data && <Rules key={JSON.stringify(settings.data)} saved={settings.data} />}
    </Async>
    <Card flush>
      <div className="record-pagination row-between"><h2>Work categories</h2>
        <button className="btn btn-primary" onClick={() => setEditor('new')}>Add category</button>
      </div>
      <Async loading={categories.loading} error={categories.error} hasData={!!categories.data} onRetry={categories.retry}>
        <DataTable rows={categories.data ?? []} rowKey={(row) => row.id} emptyTitle="No work categories"
          columns={[
            { header: 'Category', render: (row) => <><b>{row.name}</b><div className="muted small">{row.code}</div></> },
            { header: 'Requirements', render: (row) => requirements.filter(([key]) => row[key]).map(([, label]) => label.replace('Require ', '')).join(', ') || 'None' },
            { header: 'Entries', render: (row) => row.entries ?? 0 },
            { header: 'Status', render: (row) => row.is_active ? 'Active' : 'Inactive' },
          ]}
          actions={[
            { label: 'Edit', hidden: () => changing !== null, onClick: setEditor },
            { label: 'Deactivate', danger: true, hidden: (row) => !row.is_active || changing !== null, onClick: toggleCategory },
            { label: 'Reactivate', hidden: (row) => row.is_active || changing !== null, onClick: toggleCategory },
          ]} />
      </Async>
    </Card>
    {editor && <CategoryEditor category={editor} close={() => setEditor(null)} done={() => { setEditor(null); void categories.retry(); }} />}
  </div>;
}

function Rules({ saved }: { saved: svc.WorklogSettings }) {
  const toast = useToast();
  const [numbers, setNumbers] = useState(() => Object.fromEntries(rules.map(([key]) => [key, String(saved[key])])));
  const [offDay, setOffDay] = useState(saved.allow_off_day_entries);
  const [head, setHead] = useState(saved.project_head_can_approve);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const current = { numbers, offDay, head };
  const unsaved = useUnsaved(current);
  useEffect(() => { unsaved.reset(current); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  async function save() {
    const invalid = rules.find(([key, , min, max]) => !/^\d+$/.test(numbers[key]) || Number(numbers[key]) < min || Number(numbers[key]) > max);
    if (invalid) { setError(`${invalid[1]} must be between ${invalid[2]} and ${invalid[3]}.`); return; }
    setBusy(true); setError('');
    const result = await svc.worklogSettings({
      backdate_days: Number(numbers.backdate_days), max_attachments: Number(numbers.max_attachments), max_file_mb: Number(numbers.max_file_mb),
      allow_off_day_entries: offDay, project_head_can_approve: head,
    });
    setBusy(false);
    if (!result.ok) setError(explain(result)); else { toast.result(result); unsaved.reset(current); }
  }
  return <Card className="stack">
    <h2>Entry rules</h2>
    <div className="form-3">{rules.map(([key, label, min, max]) => (
      <TextField key={key} label={label} kind="digits" value={numbers[key]} onChange={(value) => setNumbers((current) => ({ ...current, [key]: value }))}
        disabled={busy} hint={`${min}–${max}`} />
    ))}</div>
    <Toggle label="Allow off-day entries" info="Lets people add work diary entries on weekly offs and holidays, for example when they worked on a Sunday." checked={offDay} onChange={setOffDay} disabled={busy} />
    <Toggle label="Allow project heads to verify entries" info="A project head can verify entries logged against their own project, besides the reporting manager." checked={head} onChange={setHead} disabled={busy} />
    {error && <Banner kind="error">{error}</Banner>}
    <SaveBar dirty={unsaved.dirty} busy={busy} onSave={() => void save()} onDiscard={() => { const o = unsaved.original; if (o) { setNumbers(o.numbers); setOffDay(o.offDay); setHead(o.head); } setError(''); }} />
  </Card>;
}

function CategoryEditor({ category, close, done }: { category: svc.WorkCategory | 'new'; close: () => void; done: () => void }) {
  const toast = useToast();
  const [form, setForm] = useState<Omit<svc.CategoryFields, 'code'>>(() => category === 'new' ? blank : {
    name: category.name, description: category.description ?? '',
    requires_attachment: category.requires_attachment, requires_location: category.requires_location, requires_project: category.requires_project,
  });
  const [customCode, setCustomCode] = useState<string | null>(category === 'new' ? null : category.code);
  const code = customCode ?? suggestCode(form.name);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = <K extends keyof typeof form,>(key: K) => (value: typeof form[K]) => setForm((previous) => ({ ...previous, [key]: value }));
  async function save() {
    if (busy || !form.name.trim() || !code.trim()) return;
    setBusy(true); setError('');
    const fields = { ...form, name: form.name.trim(), code: code.trim(), description: form.description.trim() };
    const result = await (category === 'new' ? svc.createWorkCategory(fields) : svc.updateWorkCategory(category.id, fields));
    setBusy(false);
    if (!result.ok) { setError(explain(result)); return; }
    toast.result(result); done();
  }
  return <Modal guard open title={category === 'new' ? 'Add category' : 'Edit category'} onClose={() => { if (!busy) close(); }}
    footer={<><button className="btn" disabled={busy} onClick={close}>Cancel</button>
      <button className="btn btn-primary" disabled={busy || !form.name.trim() || !code.trim()} onClick={() => void save()}>Save category</button></>}>
    <div className="stack">
      <div className="form-2">
        <TextField label="Name" required value={form.name} onChange={set('name')} disabled={busy} />
        <TextField label="Code" required uppercase kind="no-space" maxLength={30} value={code} onChange={setCustomCode} disabled={busy}
          hint={category === 'new' ? 'Suggested from the name. You can edit it.' : undefined} />
      </div>
      <TextField label="Description" multiline value={form.description} onChange={set('description')} disabled={busy} />
      {requirements.map(([key, label]) => <Toggle key={key} label={label} checked={form[key]} onChange={set(key)} disabled={busy} />)}
      {error && <Banner kind="error">{error}</Banner>}
    </div>
  </Modal>;
}
