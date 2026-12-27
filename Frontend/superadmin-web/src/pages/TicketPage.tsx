import { Fragment, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlarmClock, ArrowDown, ArrowLeft, Check, Building2, CircleAlert, Clock, FileText, Lock, Mail, MessageSquare, Paperclip, Phone, Send, Star, UserRound, X,
} from 'lucide-react';
import { useAuth } from '../core/auth';
import { fileSize, fmtDateTime, titleCase } from '../core/format';
import { useLoad } from '../core/useLoad';
import { useToast } from '../components/toast';
import { Avatar, Badge, Card, Empty, Field, Loading, Spinner } from '../components/ui';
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

          <Chat ticket={d} onSent={(n) => t.setData(n)} />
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

          <Card title="Request Details" icon={<FileText />}>
            <div className="row wrap gap-s">
              <Badge tone="grey">{categoryOf(d.category)}</Badge>
              {d.module && <Badge tone="grey">{d.module}</Badge>}
              <Badge tone="grey">{titleCase(d.source)}</Badge>
              {d.app_version && <Badge tone="grey">v{d.app_version}</Badge>}
            </div>
            {d.page_url && <div className="cell-sub mt-s" style={{ overflowWrap: 'anywhere' }}>{d.page_url}</div>}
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

const isImage = (a: Attachment) => /^image\//.test(a.content_type || '') || /\.(png|jpe?g|gif|webp)$/i.test(a.file_name);

function Files({ list, mine }: { list: Attachment[]; mine?: boolean }) {
  if (!list?.length) return null;
  return (
    <div className={`chat-files ${mine ? 'mine' : ''}`}>
      {list.map((a) => isImage(a) && a.url ? (
        <a key={a.id} className="chat-img" href={a.url} target="_blank" rel="noreferrer"><img src={a.url} alt={a.file_name} loading="lazy" /></a>
      ) : (
        <a key={a.id} className="chat-file" href={a.url ?? undefined} target="_blank" rel="noreferrer">
          <span className="cf-icon"><Paperclip /></span>
          <span className="cf-text"><span className="cf-name">{a.file_name}</span><span className="cf-size">{fileSize(a.file_size)}</span></span>
        </a>
      ))}
    </div>
  );
}

type Item = { key: string; author: string | null; side: 'them' | 'mine'; kind: 'customer' | 'support' | 'internal'; body: string; at: string; files: Attachment[]; first?: boolean };

const dayKey = (iso: string) => new Date(iso).toDateString();
const dayLabel = (iso: string) => {
  const d = new Date(iso); const now = new Date();
  const y = new Date(now); y.setDate(now.getDate() - 1);
  if (d.toDateString() === now.toDateString()) return 'Today';
  if (d.toDateString() === y.toDateString()) return 'Yesterday';
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: d.getFullYear() === now.getFullYear() ? undefined : 'numeric' });
};
const timeOf = (iso: string) => new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });

function Chat({ ticket: d, onSent }: { ticket: TicketDetail; onSent: (t: TicketDetail) => void }) {
  const items: Item[] = [
    { key: 'req', author: d.raised_by?.name ?? 'Customer', side: 'them', kind: 'customer', body: d.description, at: d.created_at, files: d.attachments, first: true },
    ...d.messages.map((m): Item => ({
      key: String(m.id), author: m.author_name, side: m.from_support || m.is_internal ? 'mine' : 'them',
      kind: m.is_internal ? 'internal' : m.from_support ? 'support' : 'customer', body: m.body, at: m.created_at, files: m.attachments,
    })),
  ];
  const box = useRef<HTMLDivElement>(null);
  const [atBottom, setAtBottom] = useState(true);
  const toBottom = (smooth = false) => box.current?.scrollTo({ top: box.current.scrollHeight, behavior: smooth ? 'smooth' : 'auto' });
  useLayoutEffect(() => { toBottom(); }, [d.messages.length]);
  const onScroll = () => { const b = box.current; if (b) setAtBottom(b.scrollHeight - b.scrollTop - b.clientHeight < 60); };
  const replies = d.messages.filter((m) => !m.is_internal).length;
  const notes = d.messages.length - replies;

  return (
    <div className="chat card">
      <div className="chat-head">
        <MessageSquare size={17} />
        <b>Conversation</b>
        <span className="muted">{replies} {replies === 1 ? 'reply' : 'replies'}{notes ? ` · ${notes} internal ${notes === 1 ? 'note' : 'notes'}` : ''}</span>
      </div>
      <div className="chat-body" ref={box} onScroll={onScroll}>
        {items.map((m, i) => {
          const prev = items[i - 1];
          const newDay = !prev || dayKey(prev.at) !== dayKey(m.at);
          const grouped = !newDay && prev && prev.author === m.author && prev.kind === m.kind && new Date(m.at).getTime() - new Date(prev.at).getTime() < 5 * 60_000;
          return (
            <Fragment key={m.key}>
              {newDay && <div className="chat-day"><span>{dayLabel(m.at)}</span></div>}
              <div className={`chat-row ${m.side} ${m.kind} ${grouped ? 'grouped' : ''}`}>
                {m.side === 'them' && (grouped ? <span className="chat-av-gap" /> : <Avatar name={m.author} />)}
                <div className="chat-col">
                  {!grouped && (
                    <div className="chat-name">
                      {m.kind === 'internal' && <Lock size={12} />}
                      <b>{m.side === 'mine' ? (m.author ?? 'Support') : (m.author ?? 'Customer')}</b>
                      {m.kind === 'internal' && <span>Internal note · only the platform team sees this</span>}
                      {m.first && <span>Opened the ticket</span>}
                    </div>
                  )}
                  {m.body && <div className="chat-bubble">{m.body}</div>}
                  <Files list={m.files} mine={m.side === 'mine'} />
                  <div className="chat-time">{timeOf(m.at)}{m.side === 'mine' && m.kind === 'support' && <Check size={13} />}</div>
                </div>
              </div>
            </Fragment>
          );
        })}
        {d.messages.length === 0 && <div className="chat-hint">No replies yet. Your reply appears here, and the customer is notified.</div>}
      </div>
      {!atBottom && <button className="chat-jump" onClick={() => toBottom(true)} title="Newest Message"><ArrowDown size={16} /></button>}
      {d.can_reply ? <Composer ticket={d} onSent={onSent} /> : <div className="chat-closed"><Lock size={14} />This ticket is closed. Reopen it from Status to reply.</div>}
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
  const ta = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { const el = ta.current; if (el) { el.style.height = 'auto'; el.style.height = Math.min(el.scrollHeight, 180) + 'px'; } }, [body]);

  const send = async () => {
    if (!body.trim() || busy) return;
    setBusy(true); setMsg('');
    const r = await api.ticketReply(ticket.id, body.trim(), internal, status, files);
    setBusy(false);
    if (!r.ok || !r.data) { setMsg(Object.values(r.errors)[0]?.[0] || r.message); return; }
    toast(true, r.message || 'Sent.');
    setBody(''); setFiles([]); setStatus('');
    onSent(r.data);
  };

  return (
    <div className={`chat-compose ${internal ? 'internal' : ''}`}>
      {msg && <div className="alert bad" style={{ marginBottom: 8 }}><CircleAlert />{msg}</div>}
      <div className="cc-tabs">
        <button type="button" className={!internal ? 'on' : ''} onClick={() => setInternal(false)}><Send size={13} />Reply To Customer</button>
        <button type="button" className={internal ? 'on' : ''} onClick={() => setInternal(true)}><Lock size={13} />Internal Note</button>
      </div>
      {files.length > 0 && (
        <div className="cc-files">
          {files.map((f, i) => (
            <span key={i} className="file-chip"><Paperclip />{f.name}<button className="icon-btn" style={{ width: 20, height: 20 }} onClick={() => setFiles(files.filter((_, j) => j !== i))}><X /></button></span>
          ))}
        </div>
      )}
      <div className="cc-row">
        <input ref={ref} type="file" multiple hidden onChange={(e) => { setFiles([...files, ...Array.from(e.target.files ?? [])].slice(0, 5)); e.target.value = ''; }} />
        <button className="icon-btn cc-attach" onClick={() => ref.current?.click()} disabled={files.length >= 5} title="Attach Files (Up To 5)"><Paperclip /></button>
        <textarea ref={ta} rows={1} placeholder={internal ? 'Write a note for the platform team…' : 'Type your reply…'} value={body}
          onChange={(e) => setBody(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); void send(); } }} />
        <button className="cc-send" disabled={busy || !body.trim()} onClick={send} title={internal ? 'Add Note' : 'Send Reply'}>{busy ? <Spinner /> : internal ? <Lock size={17} /> : <Send size={17} />}</button>
      </div>
      <div className="cc-foot">
        <select className="select" value={status} onChange={(e) => setStatus(e.target.value)} title="Then Set Status">
          <option value="">Keep status: {statusOf(ticket.status).label}</option>
          {TICKET_STATUS.filter((s) => s.id !== ticket.status).map((s) => <option key={s.id} value={s.id}>Then set status: {s.label}</option>)}
        </select>
        <span className="muted">Ctrl + Enter to send</span>
      </div>
    </div>
  );
}
