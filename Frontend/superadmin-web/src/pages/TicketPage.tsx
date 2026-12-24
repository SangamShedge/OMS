import { useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlarmClock, ArrowLeft, Building2, CircleAlert, Clock, FileText, Lock, Mail, MessageSquare, Paperclip, Phone, Send, Star, UserRound, X,
} from 'lucide-react';
import { useAuth } from '../core/auth';
import { fileSize, fmtDateTime, titleCase } from '../core/format';
import { useLoad } from '../core/useLoad';
import { useToast } from '../components/toast';
import { Avatar, Badge, Card, Empty, Field, Loading, Spinner, Switch } from '../components/ui';
import { CATEGORIES, PRIORITIES, TICKET_STATUS, categoryOf, priorityOf, statusOf } from '../config/labels';
import * as api from '../services/api';
import type { Attachment, TicketDetail } from '../services/models';

export default function TicketPage() {
  const { id } = useParams();
  const tid = Number(id);
  const toast = useToast();
  const { profile } = useAuth();
  const t = useLoad(() => api.ticketDetail(tid), [tid]);
  const settings = useLoad(() => api.supportSettings());
  const [saving, setSaving] = useState('');

  if (t.loading && !t.data) return <Loading />;
  if (!t.data) return <Empty icon={<MessageSquare />} title="Ticket Not Found" text={t.error} action={<Link className="btn" to="/support">Back</Link>} />;
  const d = t.data;
  const st = statusOf(d.status); const pr = priorityOf(d.priority);

  const apply = async (key: string, run: () => Promise<{ ok: boolean; message: string; data: TicketDetail | null }>) => {
    setSaving(key);
    const r = await run();
    setSaving('');
    toast(r.ok, r.message || (r.ok ? 'Saved.' : 'Failed.'));
    if (r.ok && r.data) t.setData(r.data);
  };

  return (
    <>
      <Link to="/support" className="back-link"><ArrowLeft size={14} />Support</Link>
      <div className="page-head">
        <div style={{ minWidth: 0 }}>
          <div className="row gap-s wrap"><span className="mono muted">{d.number}</span><Badge tone={st.tone}>{st.label}</Badge><Badge tone={pr.tone}>{pr.label}</Badge>{d.is_overdue && <Badge tone="red" icon={<AlarmClock />}>Overdue {d.overdue_type ? titleCase(d.overdue_type) : ''}</Badge>}</div>
          <h1 style={{ marginTop: 6 }}>{d.subject}</h1>
          <p>{d.organization.name} · {d.raised_by?.name ?? '–'} · {fmtDateTime(d.created_at)}</p>
        </div>
      </div>

      <div className="split">
        <div className="stack">
          <Card title="Request" icon={<FileText />}>
            <div style={{ whiteSpace: 'pre-wrap' }}>{d.description}</div>
            <Files list={d.attachments} />
            <div className="row wrap gap-s mt-s">
              <Badge tone="grey">{categoryOf(d.category)}</Badge>
              {d.module && <Badge tone="grey">{d.module}</Badge>}
              <Badge tone="grey">{titleCase(d.source)}</Badge>
              {d.app_version && <Badge tone="grey">v{d.app_version}</Badge>}
            </div>
            {d.page_url && <div className="cell-sub mt-s" style={{ overflowWrap: 'anywhere' }}>{d.page_url}</div>}
          </Card>

          {d.cleanup_preview && (
            <Card title="Storage Clean-up Preview" icon={<FileText />}>
              <div className="stack" style={{ gap: 10 }}>
                <div className="row wrap gap-s">
                  {d.cleanup_preview.total_files != null && <Badge tone="grey">{d.cleanup_preview.total_files} files</Badge>}
                  {d.cleanup_preview.estimated_bytes != null && <Badge tone="blue">{fileSize(d.cleanup_preview.estimated_bytes)} estimated</Badge>}
                </div>
                {(d.cleanup_preview.items ?? []).length > 0 && (
                  <div className="table-wrap">
                    <table className="table">
                      <thead><tr><th>Type</th><th>Files</th><th>Size</th></tr></thead>
                      <tbody>
                        {(d.cleanup_preview.items ?? []).map((it) => (
                          <tr key={it.type}>
                            <td>{it.label || titleCase(it.type)}</td>
                            <td>{it.files}</td>
                            <td>{fileSize(it.estimated_bytes)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
                {d.cleanup_preview.run_with && (
                  <div>
                    <button
                      className="btn primary sm"
                      disabled={saving === 'cleanup'}
                      onClick={async () => {
                        setSaving('cleanup');
                        const r = await api.stRunCleanup(d.cleanup_preview!.run_with!);
                        setSaving('');
                        toast(r.ok, r.message || (r.ok ? 'Clean-up started.' : 'Clean-up failed.'));
                        if (r.ok) t.reload();
                      }}
                    >
                      {saving === 'cleanup' ? <Spinner /> : null} Run clean-up
                    </button>
                  </div>
                )}
              </div>
            </Card>
          )}

          <Card title={`Conversation (${d.messages.length})`} icon={<MessageSquare />}>
            {d.messages.length === 0 ? <div className="muted">No replies yet.</div> : (
              <div className="thread">
                {d.messages.map((m) => (
                  <div key={m.id} className={`msg ${m.is_internal ? 'internal' : m.from_support ? 'support' : ''}`}>
                    <Avatar name={m.author_name} />
                    <div className="bubble">
                      <div className="meta">
                        <b>{m.author_name ?? '–'}</b>
                        {m.is_internal ? <Badge tone="amber" icon={<Lock />}>Internal Note</Badge> : m.from_support ? <Badge tone="blue">Support</Badge> : <Badge tone="grey">Customer</Badge>}
                        <span>{fmtDateTime(m.created_at)}</span>
                      </div>
                      <div className="body">{m.body}</div>
                      <Files list={m.attachments} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {d.can_reply ? <Composer ticket={d} onSent={(n) => t.setData(n)} /> : <div className="alert info"><Lock />Closed. Reopen it from Status to reply.</div>}
        </div>

        <div className="stack">
          <Card title="Manage" icon={<Clock />}>
            <div className="stack" style={{ gap: 14 }}>
              <Field label="Status">
                <select className="select" value={d.status} disabled={saving === 'status'} onChange={(e) => apply('status', () => api.ticketUpdate(d.id, { status: e.target.value }))}>
                  {TICKET_STATUS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
                </select>
              </Field>
              <Field label="Priority" hint="Changing it resets the targets.">
                <select className="select" value={d.priority} disabled={saving === 'priority'} onChange={(e) => apply('priority', () => api.ticketUpdate(d.id, { priority: e.target.value }))}>
                  {PRIORITIES.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
                </select>
              </Field>
              <Field label="Category">
                <select className="select" value={d.category} disabled={saving === 'category'} onChange={(e) => apply('category', () => api.ticketUpdate(d.id, { category: e.target.value }))}>
                  {CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
                </select>
              </Field>
              <Field label="Assignee">
                <div className="row gap-s">
                  <select className="select" value={d.assigned_to ?? ''} disabled={saving === 'assign'}
                    onChange={(e) => apply('assign', () => api.ticketAssign(d.id, e.target.value ? Number(e.target.value) : null))}>
                    <option value="">Unassigned</option>
                    {(settings.data?.agents ?? []).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                  </select>
                  {profile && d.assigned_to !== profile.id && (
                    <button className="btn" title="Assign To Me" onClick={() => apply('assign', () => api.ticketAssign(d.id, profile.id))}><UserRound /></button>
                  )}
                </div>
              </Field>
            </div>
          </Card>

          <Card title="Targets" icon={<AlarmClock />}>
            <dl className="dl">
              <div><dt>First Response Due</dt><dd>{fmtDateTime(d.first_response_due)}</dd></div>
              <div><dt>Responded</dt><dd>{fmtDateTime(d.first_responded_at)}</dd></div>
              <div><dt>Resolution Due</dt><dd>{fmtDateTime(d.resolution_due)}</dd></div>
              <div><dt>Resolved</dt><dd>{fmtDateTime(d.resolved_at)}</dd></div>
              {d.closed_at && <div className="full"><dt>Closed</dt><dd>{fmtDateTime(d.closed_at)} {d.closed_reason && <span className="muted">({titleCase(d.closed_reason)})</span>}</dd></div>}
            </dl>
          </Card>

          <Card title="Organization" icon={<Building2 />} actions={<Link className="btn sm ghost" to={`/organizations/${d.organization.id}`}>Open</Link>}>
            <div className="cell-main">{d.organization.name}</div>
            <ul className="list-plain mt-s">
              <li><UserRound size={15} className="muted" />{d.organization.owner_name || '–'}</li>
              <li><Mail size={15} className="muted" />{d.organization.owner_email ? <a href={`mailto:${d.organization.owner_email}`}>{d.organization.owner_email}</a> : '–'}</li>
              <li><Phone size={15} className="muted" />{d.organization.owner_mobile ? <a href={`tel:${d.organization.owner_mobile}`}>{d.organization.owner_mobile}</a> : '–'}</li>
            </ul>
          </Card>

          {d.rating != null && (
            <Card title="Rating" icon={<Star />}>
              <div className="row gap-s">{[1, 2, 3, 4, 5].map((n) => <Star key={n} size={18} fill={n <= (d.rating ?? 0) ? '#f5a524' : 'none'} color="#f5a524" />)}</div>
              {d.rating_feedback && <div className="mt-s" style={{ whiteSpace: 'pre-wrap' }}>{d.rating_feedback}</div>}
            </Card>
          )}
        </div>
      </div>
    </>
  );
}

function Files({ list }: { list: Attachment[] }) {
  if (!list?.length) return null;
  return (
    <div className="files">
      {list.map((a) => (
        <a key={a.id} className="file-chip" href={a.url ?? undefined} target="_blank" rel="noreferrer"><Paperclip />{a.file_name}<span className="muted">{fileSize(a.file_size)}</span></a>
      ))}
    </div>
  );
}

function Composer({ ticket, onSent }: { ticket: TicketDetail; onSent: (t: TicketDetail) => void }) {
  const toast = useToast();
  const [body, setBody] = useState('');
  const [internal, setInternal] = useState(false);
  const [status, setStatus] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const ref = useRef<HTMLInputElement>(null);

  const send = async () => {
    if (!body.trim()) return;
    setBusy(true); setMsg('');
    const r = await api.ticketReply(ticket.id, body.trim(), internal, status, files);
    setBusy(false);
    if (!r.ok || !r.data) { setMsg(Object.values(r.errors)[0]?.[0] || r.message); return; }
    toast(true, r.message || 'Sent.');
    setBody(''); setFiles([]); setStatus('');
    onSent(r.data);
  };

  return (
    <div className="stack" style={{ gap: 8 }}>
      {msg && <div className="alert bad"><CircleAlert />{msg}</div>}
      <div className={`composer ${internal ? 'internal' : ''}`}>
        <textarea placeholder={internal ? 'Internal note, only the platform team sees this' : 'Reply to the customer'} value={body} onChange={(e) => setBody(e.target.value)} />
        {files.length > 0 && (
          <div className="files" style={{ padding: '0 12px 8px', marginTop: 0 }}>
            {files.map((f, i) => (
              <span key={i} className="file-chip"><Paperclip />{f.name}<button className="icon-btn" style={{ width: 20, height: 20 }} onClick={() => setFiles(files.filter((_, j) => j !== i))}><X /></button></span>
            ))}
          </div>
        )}
        <div className="bar">
          <input ref={ref} type="file" multiple hidden onChange={(e) => { setFiles([...files, ...Array.from(e.target.files ?? [])].slice(0, 5)); e.target.value = ''; }} />
          <button className="btn sm ghost" onClick={() => ref.current?.click()} disabled={files.length >= 5} title="Attach (Up To 5)"><Paperclip /></button>
          <Switch checked={internal} onChange={setInternal} label={<span className="row gap-s"><Lock size={14} />Internal Note</span>} />
          <span style={{ flex: 1 }} />
          <select className="select" style={{ width: 'auto', height: 32 }} value={status} onChange={(e) => setStatus(e.target.value)} title="Then Set Status">
            <option value="">Keep Status</option>
            {TICKET_STATUS.filter((s) => s.id !== ticket.status).map((s) => <option key={s.id} value={s.id}>Then: {s.label}</option>)}
          </select>
          <button className="btn primary sm" disabled={busy || !body.trim()} onClick={send}>{busy ? <Spinner /> : internal ? <Lock /> : <Send />}{internal ? 'Add Note' : 'Send Reply'}</button>
        </div>
      </div>
    </div>
  );
}
