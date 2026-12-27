import { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { FileText, Info, LifeBuoy, MessagesSquare, Paperclip, Send, UserCheck } from 'lucide-react';
import { Card, BackLink, Banner } from '../../components/Page';
import { DetailHero, InfoSection } from '../../components/Detail';
import { Async } from '../../components/EmptyState';
import { StatusBadge, ToneBadge } from '../../components/Badge';
import { Modal } from '../../components/Modal';
import { FileLink } from '../../components/FileLink';
import { SelectField, TextField, CheckField } from '../../components/Field';
import { EmployeeCombobox, useEmployees } from '../../components/EmployeePicker';
import { useToast } from '../../components/Toast';
import { useAuth } from '../../core/auth';
import { useApi } from '../../core/useApi';
import { decodeId } from '../../core/idcode';
import { explain } from '../../core/helpers';
import { fmtDateTime } from '../../core/format';
import { TICKET_PRIORITIES } from '../../models/helpdesk';
import type { TicketDetail as Detail, TicketStatus } from '../../models/helpdesk';
import * as svc from '../../services/helpdesk';
import { PRIORITY_TEXT, PRIORITY_TONE, STATUS_TEXT, moveText } from './labels';

const BAD = { ok: false as const, status: 0, message: 'This ticket link is not valid.', data: null, errors: {}, raw: {} };

/**
 * One ticket: description, the conversation (system lines are small grey; internal notes carry a yellow badge),
 * a reply box, and a side panel. Every button comes from `allowed_actions`, so nobody sees a button the server would refuse.
 */
export default function TicketDetail() {
  const { id } = useParams(); const tid = decodeId(id);
  const toast = useToast(); const { profile } = useAuth();
  const q = useApi(() => (tid ? svc.ticketDetail(tid) : Promise.resolve(BAD)), [tid]);
  const [d, setD] = useState<Detail | null>(null);
  useEffect(() => { if (q.data) setD(q.data); }, [q.data]);
  /** Every action answers with the fresh ticket, so the page updates without another request. */
  const apply = (r: { ok: boolean; data: Detail | null }) => { if (r.ok && r.data) setD(r.data); };

  const [msg, setMsg] = useState(''); const [internal, setInternal] = useState(false); const [file, setFile] = useState<File | null>(null); const [msgErr, setMsgErr] = useState(''); const [busy, setBusy] = useState(false);
  const [move, setMove] = useState<TicketStatus | null>(null); const [note, setNote] = useState(''); const [moveErr, setMoveErr] = useState('');
  const pickFile = useRef<HTMLInputElement>(null);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { const box = end.current?.parentElement; if (box) box.scrollTop = box.scrollHeight; }, [d?.comments.length]); // scroll the card, not the page

  if (!d) return <div className="page"><BackLink to="/helpdesk/my">Back</BackLink><Async loading={q.loading} error={q.error} hasData={false} onRetry={q.retry}><span /></Async></div>;
  const t = d.ticket, a = d.allowed_actions;
  const staff = d.my_roles.includes('HANDLER') || d.my_roles.includes('MANAGER');
  const raiser = d.my_roles.includes('RAISER') && !staff;

  async function send() {
    if (!msg.trim()) { setMsgErr('Write a message first.'); return; }
    setBusy(true); setMsgErr('');
    const r = await svc.ticketComment(t.id, msg.trim(), internal, file);
    setBusy(false);
    if (!r.ok) { setMsgErr(explain(r)); toast.err(explain(r)); return; }
    apply(r); setMsg(''); setFile(null); setInternal(false);
  }
  async function doMove() {
    if (!move) return;
    setBusy(true); setMoveErr('');
    const r = await svc.ticketStatus(t.id, move, note.trim() || undefined);
    setBusy(false);
    if (!r.ok) { setMoveErr(explain(r)); toast.err(explain(r)); return; }
    toast.result(r); apply(r); setMove(null); setNote('');
  }

  return (
    <div className="page">
      <BackLink to={staff ? '/helpdesk/queue' : '/helpdesk/my'}>{staff ? 'Back to the queue' : 'Back to my tickets'}</BackLink>
      <div className="detail-layout">
      <DetailHero icon={<LifeBuoy size={26} />} tone="amber" title={t.subject} subtitle={t.category?.name ?? 'Helpdesk ticket'}
        tags={<><span className="tag-code">{t.ticket_code}</span><StatusBadge status={t.status} label={STATUS_TEXT[t.status]} /><ToneBadge tone={PRIORITY_TONE[t.priority]}>{PRIORITY_TEXT[t.priority]}</ToneBadge></>}
        actions={a.status_moves.length > 0 ? <>{a.status_moves.map((s) => {
          const m = moveText(s, t.status, raiser);
          return <button key={s} className={`btn ${s === 'RESOLVED' || s === 'CLOSED' ? '' : 'btn-primary'}`} onClick={() => { setMove(s); setNote(''); setMoveErr(''); }}>{m.label}</button>;
        })}</> : undefined}
        facts={[['Raised by', t.raised_by?.full_name ?? '—'], ['Handled by', t.assigned_to?.full_name ?? 'Nobody yet'], ['Raised', fmtDateTime(t.created_at)], ['Last update', fmtDateTime(t.updated_at)]]} />
      {t.status === 'RESOLVED' && raiser && <Banner kind="success">The team marked this as resolved. If it is fixed, confirm and close it. If not, reopen it and say what is still wrong.</Banner>}
      {t.status === 'CLOSED' && <Banner kind="info">This ticket is closed. It can no longer be changed or answered.</Banner>}

      <div className="ticket-grid">
        <div className="stack">
          <InfoSection icon={<FileText size={16} />} title="What was reported">
            <p style={{ whiteSpace: 'pre-wrap', margin: '0 0 6px' }}>{t.description}</p>
            {t.attachment && <div><Paperclip size={14} /> <FileLink file={t.attachment}>Attachment</FileLink></div>}
          </InfoSection>
          <InfoSection icon={<MessagesSquare size={16} />} title="Conversation">
            <div className="thread">
              {d.comments.length === 0 && <div className="muted small">No messages yet.</div>}
              {d.comments.map((c) => c.is_system
                ? <div key={c.id} className="thread-sys">{c.message} <span>· {fmtDateTime(c.created_at)}</span></div>
                : (
                  <div key={c.id} className={`thread-msg ${c.is_internal ? 'internal' : ''} ${c.author && c.author.id === profile?.id ? 'mine' : ''}`}>
                    <div className="thread-meta"><b>{c.author?.name ?? 'Someone'}</b>{c.is_internal && <ToneBadge tone="pending">Internal</ToneBadge>}<span className="muted small">{fmtDateTime(c.created_at)}</span></div>
                    <div style={{ whiteSpace: 'pre-wrap' }}>{c.message}</div>
                    {c.attachment && <div className="small"><Paperclip size={13} /> <FileLink file={c.attachment}>Attachment</FileLink></div>}
                  </div>))}
              <div ref={end} />
            </div>
            {a.comment ? (
              <div className="stack-sm" style={{ marginTop: 12 }}>
                <TextField label={internal ? 'Internal note (the person who raised it cannot see this)' : 'Reply'} multiline rows={3} value={msg} onChange={(v) => { setMsg(v); setMsgErr(''); }} error={msgErr} placeholder={internal ? 'Write a note for the team…' : 'Write your reply…'} />
                {a.internal_note && <CheckField label="Internal note" hint="Only the helpdesk team sees it. Nobody is notified." checked={internal} onChange={setInternal} />}
                <div className="row-between">
                  <div className="row-actions">
                    <input ref={pickFile} type="file" hidden accept="image/*,.pdf" onChange={(e) => { setFile(e.target.files?.[0] ?? null); e.target.value = ''; }} />
                    <button className="btn btn-sm" onClick={() => pickFile.current?.click()}><Paperclip size={14} /> Attach</button>
                    {file && <span className="small">{file.name} <button className="link-btn" onClick={() => setFile(null)}>remove</button></span>}
                  </div>
                  <button className="btn btn-primary" disabled={busy} onClick={send}><Send size={16} /> {busy ? 'Sending…' : internal ? 'Save note' : 'Send reply'}</button>
                </div>
              </div>
            ) : t.status !== 'CLOSED' && <div className="small muted" style={{ marginTop: 10 }}>You cannot reply to this ticket.</div>}
          </InfoSection>
        </div>

        <div className="stack">
          <InfoSection icon={<Info size={16} />} title="Details" cols={1} rows={[
              ['Category', t.category?.name ?? '—'], ['Raised by', t.raised_by ? `${t.raised_by.full_name} (${t.raised_by.employee_code})` : '—'],
              ['Handled by', t.assigned_to ? `${t.assigned_to.full_name} (${t.assigned_to.employee_code})` : <span className="muted">Nobody yet</span>],
              ['Raised', fmtDateTime(t.created_at)], ['Last update', fmtDateTime(t.updated_at)],
              ...(t.resolved_at ? [['Resolved', fmtDateTime(t.resolved_at)] as [string, string]] : []), ...(t.closed_at ? [['Closed', fmtDateTime(t.closed_at)] as [string, string]] : []),
            ]} />
          {a.assign && <AssignCard detail={d} onDone={apply} myEmployeeId={profile?.employee?.id ?? null} />}
          {a.update && <UpdateCard detail={d} onDone={apply} />}
        </div>
      </div>
      </div>

      <Modal open={!!move} title={move ? moveText(move, t.status, raiser).label : ''} onClose={() => setMove(null)} width={460}
        footer={<><button className="btn" onClick={() => setMove(null)}>Cancel</button><button className={`btn ${move === 'CLOSED' ? 'btn-danger' : 'btn-primary'}`} disabled={busy} onClick={doMove}>{busy ? 'Saving…' : 'Yes, continue'}</button></>}>
        {move && <div className="stack-sm">
          <p>{moveText(move, t.status, raiser).hint}</p>
          <TextField label={move === 'OPEN' || move === 'ON_HOLD' ? 'Note (recommended)' : 'Note (optional)'} multiline rows={3} value={note} onChange={setNote} hint="The note is saved in the history and sent to the other person." />
          {moveErr && <div className="err">{moveErr}</div>}
        </div>}
      </Modal>
    </div>
  );
}

/** Assign to somebody. Managers can pick anyone; a handler picks themself or someone in the category's department (the server checks). */
function AssignCard({ detail, onDone, myEmployeeId }: { detail: Detail; onDone: (r: { ok: boolean; data: Detail | null }) => void; myEmployeeId: number | null }) {
  const toast = useToast();
  const emps = useEmployees(true);
  const [who, setWho] = useState(String(detail.ticket.assigned_to?.id ?? '')); const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  useEffect(() => { setWho(String(detail.ticket.assigned_to?.id ?? '')); }, [detail.ticket.assigned_to?.id]);
  async function go(id: number | null) {
    setBusy(true); setErr('');
    const r = await svc.ticketAssign(detail.ticket.id, id);
    setBusy(false);
    if (!r.ok) { setErr(explain(r)); toast.err(explain(r)); return; }
    toast.result(r); onDone(r);
  }
  const same = who === String(detail.ticket.assigned_to?.id ?? '');
  return (
    <Card>
      <h3>Assign</h3>
      <div className="stack-sm">
        {emps.failed ? <div className="small muted">The employee list is not available to you. You can still take the ticket yourself.</div>
          : <EmployeeCombobox labelText="Handled by" value={who} onChange={setWho} placeholder="Nobody" {...emps} />}
        {err && <div className="err">{err}</div>}
        <div className="row-actions">
          {!emps.failed && <button className="btn btn-primary btn-sm" disabled={busy || same} onClick={() => go(who ? Number(who) : null)}>{busy ? 'Saving…' : who ? 'Assign' : 'Remove assignee'}</button>}
          {myEmployeeId != null && detail.ticket.assigned_to?.id !== myEmployeeId && <button className="btn btn-sm" disabled={busy} onClick={() => go(myEmployeeId)}><UserCheck size={14} /> Take it myself</button>}
        </div>
      </div>
    </Card>
  );
}

/** Change priority and category. Moving it to another category moves it to that department's queue. */
function UpdateCard({ detail, onDone }: { detail: Detail; onDone: (r: { ok: boolean; data: Detail | null }) => void }) {
  const toast = useToast();
  const t = detail.ticket;
  const cats = useApi(() => svc.categoryList(), []);
  const [prio, setPrio] = useState(t.priority); const [cat, setCat] = useState(String(t.category?.id ?? '')); const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  useEffect(() => { setPrio(t.priority); setCat(String(t.category?.id ?? '')); }, [t.priority, t.category?.id]);
  const changed = prio !== t.priority || cat !== String(t.category?.id ?? '');
  async function save() {
    setBusy(true); setErr('');
    const r = await svc.ticketUpdate(t.id, { ...(prio !== t.priority ? { priority: prio } : {}), ...(cat !== String(t.category?.id ?? '') && cat ? { category_id: Number(cat) } : {}) });
    setBusy(false);
    if (!r.ok) { setErr(explain(r)); toast.err(explain(r)); return; }
    toast.result(r); onDone(r);
  }
  return (
    <Card>
      <h3>Priority and category</h3>
      <div className="stack-sm">
        <SelectField label="Priority" allowEmpty={false} value={prio} onChange={(v) => setPrio(v as typeof prio)} options={TICKET_PRIORITIES.map((p) => ({ value: p, label: PRIORITY_TEXT[p] }))} />
        {(cats.data?.length ?? 0) > 0 && <SelectField label="Category" allowEmpty={false} value={cat} onChange={setCat} options={(cats.data ?? []).filter((c) => c.is_active || String(c.id) === cat).map((c) => ({ value: String(c.id), label: c.name }))}
          hint="Another category moves the ticket to that team's queue." />}
        {err && <div className="err">{err}</div>}
        <div><button className="btn btn-primary btn-sm" disabled={busy || !changed} onClick={save}>{busy ? 'Saving…' : 'Save'}</button></div>
      </div>
    </Card>
  );
}
