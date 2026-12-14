import { Fragment, useCallback, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { FileText, Lock, Menu, MessagesSquare, Paperclip, Send, Trash2, X } from 'lucide-react';
import { Banner } from '../../components/Page';
import { FileLink } from '../../components/FileLink';
import { mediaUrl } from '../../core/media';
import { Avatar } from '../../components/Avatar';
import { SelectField } from '../../components/Field';
import { useToast } from '../../components/Toast';
import { useConfirm } from '../../components/ConfirmDialog';
import { useAuth } from '../../core/auth';
import { fmtDate, fmtTime } from '../../core/format';
import { explain } from '../../core/helpers';
import * as svc from '../../services/communications';
import * as svc2 from '../../services/business';
import type { ChatMessage, PostingPermission } from '../../models/communications';
import { ZoomImage, isImageFile } from '../../components/ImageViewer';
import './project-chat.css';

const WHO: { value: PostingPermission; label: string }[] = [
  { value: 'ADMIN_ONLY', label: 'Only admins can write' }, { value: 'ADMIN_AND_HEAD', label: 'Admins and the project head' }, { value: 'ALL_MEMBERS', label: 'Everyone on the project' },
];

/** One project's chat. New messages are fetched every 6 seconds (only while this tab is open and visible). Admins can change who may write. */
export function ChatPanel({ projectId, projectName, onShowProjects, mobileAction }: { projectId: number; projectName?: string; onShowProjects?: () => void; mobileAction?: ReactNode }) {
  const toast = useToast(); const confirm = useConfirm(); const { profile, can } = useAuth();
  const [msgs, setMsgs] = useState<ChatMessage[]>([]); const [canPost, setCanPost] = useState(false); const [perm, setPerm] = useState<PostingPermission>('ALL_MEMBERS');
  const [err, setErr] = useState(''); const [loading, setLoading] = useState(true); const [more, setMore] = useState(false);
  const [text, setText] = useState(''); const [files, setFiles] = useState<File[]>([]); const [busy, setBusy] = useState(false);
  const box = useRef<HTMLDivElement>(null); const pick = useRef<HTMLInputElement>(null); const last = useRef(0);
  const followLatest = useRef(true);
  const loadingOlder = useRef(false);
  const [olderBusy, setOlderBusy] = useState(false);
  const admin = can('project.manage');
  // Admins and the project head may delete anyone's message; a member only their own (server rule).
  const [head, setHead] = useState(false);
  useEffect(() => { if (admin) return; void svc2.myProjects(false).then((r) => setHead(!!r.data?.projects.some((a) => a.project_id === projectId && a.is_project_head))); }, [admin, projectId]);

  const load = useCallback(async (first: boolean) => {
    const r = await svc.chatMessages(first || !last.current ? { project_id: projectId, limit: 50 } : { project_id: projectId, since_id: last.current });
    if (!r.ok || !r.data) { if (first) { setErr(explain(r)); setLoading(false); } return; }
    setErr(''); setCanPost(r.data.can_current_user_post); setPerm(r.data.posting_permission);
    const got = r.data.messages;
    if (first || !last.current) { setMsgs(got); setMore(got.length >= 50); } else if (got.length) setMsgs((m) => [...m, ...got.filter((x) => !m.some((y) => y.id === x.id))]);
    if (got.length) last.current = Math.max(last.current, ...got.map((x) => x.id));
    setLoading(false);
    if (got.length && (first || followLatest.current)) requestAnimationFrame(() => {
      if (box.current && (first || followLatest.current)) box.current.scrollTop = box.current.scrollHeight;
    });
  }, [projectId]);

  useEffect(() => {
    followLatest.current = true;
    last.current = 0; setMsgs([]); setLoading(true); void load(true);
    const t = window.setInterval(() => { if (document.visibilityState === 'visible') void load(false); }, 6000);
    return () => window.clearInterval(t);
  }, [load]);

  async function older() {
    const first = msgs[0];
    if (!first || loadingOlder.current) return;
    loadingOlder.current = true;
    setOlderBusy(true);
    try {
      const r = await svc.chatMessages({ project_id: projectId, before_id: first.id, limit: 50 });
      if (!r.ok || !r.data) { toast.err(explain(r)); return; }
      const list = box.current;
      const previousHeight = list?.scrollHeight ?? 0;
      const previousTop = list?.scrollTop ?? 0;
      const olderMessages = r.data.messages;
      setMsgs((current) => [...olderMessages.filter((message) => !current.some((item) => item.id === message.id)), ...current]);
      setMore(olderMessages.length >= 50);
      requestAnimationFrame(() => {
        if (list) list.scrollTop = previousTop + list.scrollHeight - previousHeight;
      });
    } finally {
      loadingOlder.current = false;
      setOlderBusy(false);
    }
  }
  async function send() {
    if (!canPost || busy || (!text.trim() && !files.length)) return;
    setBusy(true); // The server needs some text with every message, so a file sent alone gets its file name as the text.
    const r = await svc.chatSend(projectId, text.trim() || files.map((f) => f.name).join(', ').slice(0, 2000), files); setBusy(false);
    if (!r.ok) { toast.err(explain(r)); return; }
    setText(''); setFiles([]); followLatest.current = true; await load(false);
  }
  async function del(m: ChatMessage) {
    if (!(await confirm({ title: 'Delete message', message: 'Delete this message for everyone?', confirmText: 'Delete', danger: true }))) return;
    const r = await svc.chatDelete(m.id); toast.result(r);
    if (r.ok) setMsgs((x) => x.map((y) => (y.id === m.id ? { ...y, is_deleted: true, body: '', attachments: [] } : y)));
  }
  async function changePerm(v: string) {
    const r = await svc.chatSettingsSave(projectId, v as PostingPermission); toast.result(r); if (r.ok) { setPerm(v as PostingPermission); void load(true); }
  }

  return (
    <section className="project-chat" aria-label={projectName ? `${projectName} chat` : 'Project conversation'}>
      <header className="project-chat-header">
        <div className="project-chat-heading">
          {onShowProjects && <button type="button" className="icon-btn project-chat-back"
            aria-label="Show project list" onClick={onShowProjects}><Menu size={20} aria-hidden="true" /></button>}
          <span className="project-chat-mark"><MessagesSquare size={21} aria-hidden="true" /></span>
          <div><h3>{projectName || 'Project conversation'}</h3><span className="small muted">Project team</span></div>
        </div>
        {mobileAction && <div className="project-chat-mobile-action">{mobileAction}</div>}
        {admin && <div className="project-chat-settings"><SelectField label="Who can write here" allowEmpty={false}
          value={perm} onChange={changePerm} options={WHO} /></div>}
      </header>

      <div className="project-chat-history" ref={box} aria-label="Messages" onScroll={(event) => {
        const list = event.currentTarget;
        followLatest.current = list.scrollHeight - list.scrollTop - list.clientHeight < 80;
      }}>
        {more && <button type="button" className="btn btn-sm project-chat-older" onClick={older} disabled={olderBusy}>
          {olderBusy ? 'Loading…' : 'Load older messages'}
        </button>}
        {err && <Banner kind="error">{err}</Banner>}
        {loading && <div className="project-chat-empty muted" role="status">Loading messages…</div>}
        {!err && !loading && msgs.length === 0 && <div className="project-chat-empty">
          <MessagesSquare size={28} aria-hidden="true" />
          <strong>No messages yet</strong>
          {canPost && <span className="muted">Start the conversation with your project team.</span>}
        </div>}
        {msgs.map((m, index) => {
          const mine = m.sender.id === profile?.id;
          const date = fmtDate(m.created_at);
          const previous = msgs[index - 1];
          const newDay = !previous || fmtDate(previous.created_at) !== date;
          const grouped = !newDay && previous.sender.id === m.sender.id;
          const canDelete = !m.is_deleted && (admin || head || (mine && Date.now() - new Date(m.created_at).getTime() < 15 * 60000));
          return (
            <Fragment key={m.id}>
              {newDay && <div className="project-chat-date"><span>{date === fmtDate(new Date().toISOString()) ? 'Today' : date}</span></div>}
              <div className={`project-chat-row${mine ? ' mine' : ''}${grouped ? ' grouped' : ''}`}>
                {!mine && <div className="project-chat-avatar">{!grouped && <Avatar name={m.sender.name} src={m.sender.profile_photo} size={32} />}</div>}
                <div className="project-chat-message">
                  {!mine && !grouped && <div className="project-chat-sender"><strong>{m.sender.name}</strong>
                    {m.sender.role_label && <span className="muted small">{m.sender.role_label}</span>}</div>}
                  <div className="project-chat-bubble">
                    {m.is_deleted ? <i className="muted">This message was deleted.</i> : <>
                      {m.body && <div className="project-chat-body">{m.body}</div>}
                      {m.attachments.length > 0 && <div className="project-chat-files">{m.attachments.map((a) => {
                        const url = mediaUrl(a.file);
                        const pics = m.attachments.flatMap((x) => { const u = mediaUrl(x.file); return u && isImageFile(x.title || x.file) ? [{ src: u, title: x.title }] : []; });
                        return isImageFile(a.title || a.file) && url
                          ? <ZoomImage key={a.id} src={url} alt={a.title || 'Image attachment'} title={a.title} gallery={pics} index={pics.findIndex((p) => p.src === url)} />
                          : <div key={a.id} className="project-chat-file"><FileText size={15} aria-hidden="true" /><FileLink file={a.file}>{a.title}</FileLink></div>;
                      })}</div>}
                    </>}
                    <div className="project-chat-meta">
                      <time dateTime={m.created_at}>{fmtTime(m.created_at)}</time>
                      {canDelete && <button type="button" className="icon-btn" aria-label="Delete message" title="Delete message" onClick={() => del(m)}><Trash2 size={13} /></button>}
                    </div>
                  </div>
                </div>
              </div>
            </Fragment>
          );
        })}
      </div>

      {canPost ? (
        <form className="project-chat-compose" onSubmit={(event) => { event.preventDefault(); void send(); }}>
          {files.length > 0 && <div className="project-chat-pending">{files.map((file, index) => (
            <span key={index} className="project-chat-file">
              <FileText size={15} aria-hidden="true" /><span>{file.name}</span>
              <button type="button" className="icon-btn" aria-label={`Remove ${file.name}`} disabled={busy}
                onClick={() => setFiles((current) => current.filter((_, i) => i !== index))}><X size={14} /></button>
            </span>
          ))}</div>}
          <div className="project-chat-entry">
            <input ref={pick} type="file" multiple hidden onChange={(event) => {
              const selected = Array.from(event.target.files ?? []);
              setFiles((current) => [...current, ...selected]); event.target.value = '';
            }} />
            <button type="button" className="btn project-chat-attach" aria-label="Attach files" title="Attach files" disabled={busy} onClick={() => pick.current?.click()}><Paperclip size={19} /></button>
            <textarea className="textarea" rows={2} maxLength={2000} aria-label="Message" placeholder="Write a message…"
              value={text} disabled={busy} onChange={(event) => setText(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); void send(); }
              }} />
            <button type="submit" className="btn btn-primary project-chat-send" aria-label="Send message" disabled={busy || (!text.trim() && !files.length)}>
              <Send size={17} aria-hidden="true" /><span>{busy ? 'Sending…' : 'Send'}</span>
            </button>
          </div>
          <div className="project-chat-hints small muted"><span>Shift + Enter for a new line</span><span>{text.length}/2000</span></div>
        </form>
      ) : !err && !loading && <div className="project-chat-readonly muted small"><Lock size={15} aria-hidden="true" /> You have read-only access to this chat.</div>}
    </section>
  );
}
