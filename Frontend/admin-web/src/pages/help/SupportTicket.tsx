import { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { CheckCircle2, LifeBuoy, Paperclip, RotateCcw, Send, Star, X } from 'lucide-react';
import { Async } from '../../components/EmptyState';
import { Avatar } from '../../components/Avatar';
import { BackLink, Banner } from '../../components/Page';
import { DetailHero, InfoSection } from '../../components/Detail';
import { TextField } from '../../components/Field';
import { useToast } from '../../components/Toast';
import { useConfirm } from '../../components/ConfirmDialog';
import { fmtDateTime } from '../../core/format';
import { explain } from '../../core/helpers';
import { decodeId } from '../../core/idcode';
import { useApi } from '../../core/useApi';
import type { SupportAttachment, SupportTicketDetail } from '../../models/support';
import * as svc from '../../services/support';
import { SupportStatusChip } from './SupportStatusChip';
import './help.css';
import { imageLinkClick } from '../../components/ImageViewer';

const BAD = { ok: false as const, status: 0, message: 'This ticket link is not valid.', data: null, errors: {}, raw: {} };
const kb = (n: number) => (n > 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

function Files({ files }: { files: SupportAttachment[] }) {
  if (!files?.length) return null;
  return <div className="sp-files">{files.map((a) => <a key={a.id} href={a.url ?? undefined} target="_blank" rel="noreferrer" className="sp-file-link" onClick={imageLinkClick(a.url, a.file_name, a.file_name)}><Paperclip size={13} />{a.file_name}<span className="muted">{kb(a.file_size)}</span></a>)}</div>;
}

/** One support ticket (batch 34): the conversation with the product team, reply, close / reopen and rating. */
export default function SupportTicket() {
  const { id } = useParams(); const tid = decodeId(id);
  const toast = useToast(); const confirm = useConfirm();
  const q = useApi(() => (tid ? svc.ticketDetail(tid) : Promise.resolve(BAD)), [tid]);
  const [local, setLocal] = useState<SupportTicketDetail | null>(null);
  const t = local && local.id === tid ? local : q.data;
  // the conversation scrolls inside its card: open at the newest message, and jump there after a reply
  const threadRef = useRef<HTMLDivElement>(null);
  useEffect(() => { const el = threadRef.current; if (el) el.scrollTop = el.scrollHeight; }, [t?.id, t?.messages.length]);
  const [msg, setMsg] = useState(''); const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [stars, setStars] = useState(0); const [hover, setHover] = useState(0); const [feedback, setFeedback] = useState('');

  async function run(p: Promise<{ ok: boolean; data: SupportTicketDetail | null }>, after?: () => void) {
    setBusy(true);
    const r = await p as Awaited<ReturnType<typeof svc.ticketDetail>>;
    setBusy(false);
    if (!r.ok) { toast.err(explain(r)); return; }
    toast.result(r); after?.();
    if (r.data && 'messages' in r.data) setLocal(r.data); else q.reload();
  }
  async function closeOrReopen(action: 'close' | 'reopen') {
    if (action === 'close' && !(await confirm({ title: 'Close ticket', message: 'Close this ticket? You can reopen it for a few days if the problem comes back.', confirmText: 'Close ticket' }))) return;
    void run(svc.ticketClose(t!.id, action));
  }

  return <div className="page">
    <BackLink to="/help?tab=tickets">Support tickets</BackLink>
    <Async loading={q.loading && !t} error={q.error} hasData={!!t} onRetry={q.retry}>
      {t && <div className="detail-layout">
        <DetailHero icon={<LifeBuoy size={26} />} tone="blue" title={t.subject} subtitle={t.category_label}
          tags={<><span className="tag-code">{t.number}</span><SupportStatusChip status={t.status} label={t.status_label} />{t.is_overdue && <span className="help-overdue">Overdue</span>}</>}
          actions={<>
            {t.status !== 'CLOSED' && <button className="btn" disabled={busy} onClick={() => void closeOrReopen('close')}><X size={16} /> Close ticket</button>}
            {t.can_reopen && <button className="btn" disabled={busy} onClick={() => void closeOrReopen('reopen')}><RotateCcw size={16} /> Reopen</button>}
          </>}
          facts={[['Priority', t.priority.charAt(0) + t.priority.slice(1).toLowerCase()], ['Raised', fmtDateTime(t.created_at)],
            ['Handled by', t.assigned_to_name ?? 'Not assigned yet'],
            [t.first_responded_at ? 'First reply' : 'First reply due', fmtDateTime(t.first_responded_at ?? t.first_response_due)],
            ['Resolve by', fmtDateTime(t.resolution_due)]]} />
        {t.status === 'WAITING_ON_CUSTOMER' && <Banner kind="warn">Our team is waiting for your reply. Answer below so we can carry on.</Banner>}
        {t.status === 'RESOLVED' && <Banner kind="success">We marked this as resolved. If it works now, close the ticket and rate us. If not, reply and it reopens.</Banner>}

        <div className="detail-split">
          <InfoSection title="Conversation">
            <div className="sp-thread" ref={threadRef}>
              <div className="sp-msg mine">
                <div className="sp-meta"><Avatar name={typeof t.raised_by === 'string' ? t.raised_by : t.raised_by?.name ?? 'You'} size={28} /><b>{typeof t.raised_by === 'string' ? t.raised_by : t.raised_by?.name ?? 'You'}</b><span className="muted small">{fmtDateTime(t.created_at)}</span></div>
                <div className="sp-body">{t.description}</div>
                <Files files={t.attachments} />
              </div>
              {t.messages.map((m) => <div key={m.id} className={`sp-msg ${m.from_support ? 'support' : 'mine'}`}>
                <div className="sp-meta">{m.from_support ? <span className="sp-badge"><LifeBuoy size={14} /></span> : <Avatar name={m.author_name} size={28} />}<b>{m.from_support ? `${m.author_name} · Support` : m.author_name}</b><span className="muted small">{fmtDateTime(m.created_at)}</span></div>
                <div className="sp-body">{m.body}</div>
                <Files files={m.attachments} />
              </div>)}
            </div>
            {t.can_reply ? <div className="stack-sm" style={{ marginTop: 14 }}>
              <TextField label="Reply" multiline rows={3} value={msg} onChange={setMsg} placeholder="Write your reply…" />
              <div className="row-between">
                <div className="row-actions">
                  <label className="btn btn-sm"><Paperclip size={14} /> Attach<input type="file" hidden multiple onChange={(e) => { setFiles((c) => [...c, ...Array.from(e.target.files ?? [])].slice(0, 5)); e.target.value = ''; }} /></label>
                  {files.map((x, i) => <span key={i} className="small">{x.name} <button className="link-btn" onClick={() => setFiles((c) => c.filter((_, j) => j !== i))}>remove</button></span>)}
                </div>
                <button className="btn btn-primary" disabled={busy || !msg.trim()} onClick={() => void run(svc.ticketReply(t.id, msg.trim(), files), () => { setMsg(''); setFiles([]); })}><Send size={16} /> Send reply</button>
              </div>
            </div> : t.status === 'CLOSED' && <div className="small muted" style={{ marginTop: 12 }}>This ticket is closed.{t.can_reopen ? ' Reopen it to write again.' : ' Raise a new ticket if you still need help.'}</div>}
          </InfoSection>

          <div className="stack">
            {(t.can_rate || t.rating) && <InfoSection icon={<Star size={16} />} title="How did we do?">
              {t.rating && !t.can_rate ? <div><div className="sp-stars">{[1, 2, 3, 4, 5].map((n) => <Star key={n} size={22} className={n <= (t.rating ?? 0) ? 'on' : ''} />)}</div>{t.rating_feedback && <p className="small muted">“{t.rating_feedback}”</p>}</div> : <div className="stack-sm">
                <div className="sp-stars" role="radiogroup" aria-label="Rating" onMouseLeave={() => setHover(0)}>
                  {[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" role="radio" aria-checked={stars === n} aria-label={`${n} star${n > 1 ? 's' : ''}`} onMouseEnter={() => setHover(n)} onClick={() => setStars(n)}>
                    <Star size={26} className={n <= (hover || stars || t.rating || 0) ? 'on' : ''} /></button>)}
                </div>
                <TextField label="Anything to add? (optional)" multiline rows={2} value={feedback} onChange={setFeedback} />
                <div><button className="btn btn-primary btn-sm" disabled={busy || !stars} onClick={() => void run(svc.ticketRate(t.id, stars, feedback.trim()))}><CheckCircle2 size={14} /> Send rating</button></div>
              </div>}
            </InfoSection>}
            <InfoSection title="Details" cols={1} rows={[
              ['Part of the app', t.module || '—'], ['Raised from', t.source === 'MOBILE' ? 'Mobile app' : 'Website'],
              t.resolved_at ? ['Resolved', fmtDateTime(t.resolved_at)] : null, t.closed_at ? ['Closed', fmtDateTime(t.closed_at)] : null,
            ]} />
          </div>
        </div>
      </div>}
    </Async>
  </div>;
}
