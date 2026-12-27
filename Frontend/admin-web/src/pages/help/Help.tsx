import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ChevronDown, ChevronRight, HelpCircle, LifeBuoy, MessageSquarePlus, Search, Ticket } from 'lucide-react';
import { Async, EmptyState } from '../../components/EmptyState';
import { Card } from '../../components/Page';
import { ServerPager } from '../../components/ServerPager';
import { FAQ } from '../../config/helpFaq';
import { fmtDateTime } from '../../core/format';
import { encodeId } from '../../core/idcode';
import { useApi } from '../../core/useApi';
import type { Pagination } from '../../models/gatepass';
import * as svc from '../../services/support';
import { useAuth } from '../../core/auth';
import { NewTicketDialog } from './NewTicketDialog';
import { SupportStatusChip } from './SupportStatusChip';
import './help.css';

type View = 'faq' | 'tickets';

/**
 * "Need help?" (batch 34). Compact banner like Reports, then two tabs:
 *  - Questions and answers: topic list on the left, answers on the right
 *  - Tickets: the organization's (or my) platform support tickets, full width
 * ?tab=tickets opens the second tab (used by the ticket page's back link).
 */
export default function Help() {
  const nav = useNavigate();
  const [params, setParams] = useSearchParams();
  const view: View = params.get('tab') === 'tickets' ? 'tickets' : 'faq';
  const setView = (v: View) => setParams(v === 'tickets' ? { tab: 'tickets' } : {}, { replace: true });

  const [q, setQ] = useState('');
  const [topic, setTopic] = useState('all');
  const [openQ, setOpenQ] = useState<string | null>(null);
  const [status, setStatus] = useState<'OPEN_ANY' | 'CLOSED'>('OPEN_ANY');
  const [page, setPage] = useState(1);
  const [raise, setRaise] = useState(false);
  const [raiseSubject, setRaiseSubject] = useState('');
  const openRaise = (subject = '') => { setRaiseSubject(subject); setRaise(true); };
  const { can: canDo, profile: me } = useAuth();
  const mayRaise = !!me?.is_org_owner || canDo('support.raise') || canDo('support.view_all');
  const opts = useApi(() => (mayRaise ? svc.supportOptions() : Promise.resolve({ ok: false as const, status: 403, message: '', data: null, errors: {}, raw: {} })), [mayRaise]);
  const canSupport = mayRaise && !!opts.data;
  // ?new=1 (profile menu, Ctrl+K) opens the Contact support pop-up straight away
  useEffect(() => {
    if (!canSupport || params.get('new') !== '1') return;
    openRaise(params.get('subject') ?? '');
    const next = new URLSearchParams(params); next.delete('new'); next.delete('subject');
    setParams(next, { replace: true });
  }, [canSupport]); // eslint-disable-line react-hooks/exhaustive-deps
  const list = useApi(() => (canSupport ? svc.ticketList({ status, page, page_size: 10 }) : Promise.resolve({ ok: true, status: 200, message: '', data: [], errors: {}, raw: {} })), [canSupport, status, page]);
  const pagination = list.raw.pagination as Pagination | undefined;
  const openCount = status === 'OPEN_ANY' ? (pagination?.total ?? list.data?.length ?? 0) : 0;

  const { canAny, organizations, profile } = useAuth();
  const mine = useMemo(() => FAQ.map((t) => ({ ...t, items: t.items.filter((f) => (!f.anyOf || canAny(f.anyOf)) && (!f.multiOrg || organizations.length > 1) && (!f.employee || !!profile?.employee)) })).filter((t) => t.items.length > 0), [canAny, organizations.length, profile?.employee]);
  const term = q.trim().toLowerCase();
  const topics = useMemo(() => mine.map((t) => ({ ...t, items: t.items.filter((f) => !term || `${f.q} ${f.a}`.toLowerCase().includes(term)) }))
    .filter((t) => (topic === 'all' || t.id === topic || !!term) && t.items.length > 0), [mine, term, topic]);
  const total = mine.reduce((n, t) => n + t.items.length, 0);
  const label = opts.data?.can_view_all ? 'Company tickets' : 'My tickets';
  const prioLabel = (code: string) => opts.data?.priorities.find((p) => p.code === code)?.label ?? code;
  const who = (r: unknown) => (r && typeof r === 'object' && 'name' in r ? String((r as { name: string }).name) : typeof r === 'string' ? r : '');

  return <div className="page help-page">
    <div className="help-bar">
      <div className="help-bar-text">
        <span className="help-eyebrow"><LifeBuoy size={14} /> Support</span>
        <h1>Need help?</h1>
        <p>{canSupport ? 'Find a quick answer, or raise a ticket and our team will get back to you.' : 'Quick answers for the pages you use.'}</p>
      </div>
      <div className="help-bar-side">
        {view === 'faq' && <label className="help-search"><Search size={17} aria-hidden="true" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search questions" aria-label="Search help" /></label>}
        {canSupport && <button className="btn help-bar-btn" onClick={() => openRaise()}><MessageSquarePlus size={16} /> Contact support</button>}
      </div>
    </div>

    {canSupport && <div className="help-tabs" role="tablist">
      <button role="tab" aria-selected={view === 'faq'} className={view === 'faq' ? 'on' : ''} onClick={() => setView('faq')}>
        <HelpCircle size={16} /> Questions and answers <em>{total}</em>
      </button>
      <button role="tab" aria-selected={view === 'tickets'} className={view === 'tickets' ? 'on' : ''} onClick={() => setView('tickets')}>
        <Ticket size={16} /> {canSupport ? label : 'Support tickets'} {openCount > 0 && <em className="hot">{openCount} open</em>}
      </button>
    </div>}

    {(view === 'faq' || !canSupport) && <>
      <div className="help-faq-layout">
        <nav className="help-topics card" aria-label="Topics">
          {[{ id: 'all', title: 'All topics', tone: 'slate', count: total }, ...mine.map((t) => ({ id: t.id, title: t.title, tone: t.tone, count: t.items.length }))].map((t) => (
            <button key={t.id} type="button" aria-current={topic === t.id && !term} className={`help-topic tone-${t.tone} ${topic === t.id && !term ? 'on' : ''}`}
              onClick={() => { setTopic(t.id); setQ(''); }}>
              <span className="help-topic-dot" /><span className="help-topic-name">{t.title}</span><em>{t.count}</em>
            </button>
          ))}
        </nav>
        <section className="help-faq" aria-label="Common questions">
          {term && <div className="small muted">Results for “{q.trim()}”</div>}
          {topics.length === 0 && <Card><EmptyState title={`No answers for “${q.trim()}”`} hint={canSupport ? 'Try other words, or ask our support team directly.' : 'Try other words, or ask your organization owner or HR to raise a support ticket.'}
            action={canSupport ? { label: 'Contact support', onClick: () => openRaise(q.trim()) } : undefined} /></Card>}
          {topics.map((t) => <div key={t.id} className={`help-group tone-${t.tone}`}>
            <h3>{t.title}</h3>
            <div className="card help-acc">
              {t.items.map((f) => {
                const id = `${t.id}:${f.q}`; const isOpen = openQ === id || !!term;
                return <div key={id} className={`help-q ${isOpen ? 'open' : ''}`}>
                  <button type="button" aria-expanded={isOpen} onClick={() => setOpenQ(openQ === id ? null : id)}><span>{f.q}</span><ChevronDown size={17} /></button>
                  {isOpen && <div className="help-a"><p>{f.a}</p>{f.link && <Link to={f.link.to} className="help-link">{f.link.label} →</Link>}</div>}
                </div>;
              })}
            </div>
          </div>)}
          {topics.length > 0 && <div className="card help-cta">
            <span className="help-cta-ico"><MessageSquarePlus size={20} /></span>
            <div className="help-cta-text"><b>Didn’t find your answer?</b>
              <span className="small muted">{canSupport ? 'Raise a ticket and our support team will reply.' : 'Ask your organization owner or HR to raise a support ticket for you.'}</span></div>
            {canSupport && <button className="btn btn-primary" onClick={() => openRaise(q.trim())}><MessageSquarePlus size={16} /> Contact support</button>}
          </div>}
        </section>
      </div>
    </>}

    {view === 'tickets' && canSupport && (opts.loading ? <Card><div className="muted small">Loading…</div></Card> : !canSupport ? (
      <Card><EmptyState title="Tickets are raised by your owner or HR" hint="Ask your organization owner to give you “Raise support tickets” in Access roles, or ask them to raise it for you." /></Card>
    ) : (
      <div className="card flush help-tickets">
        <div className="help-tickets-bar">
          <div className="help-seg" role="group" aria-label="Status">
            <button className={status === 'OPEN_ANY' ? 'on' : ''} onClick={() => { setStatus('OPEN_ANY'); setPage(1); }}>Open</button>
            <button className={status === 'CLOSED' ? 'on' : ''} onClick={() => { setStatus('CLOSED'); setPage(1); }}>Closed</button>
          </div>
          <span className="small muted help-sla">Normal requests get a first reply within {opts.data?.priorities.find((p) => p.code === 'NORMAL')?.first_response_hours ?? 24} hours.</span>
        </div>
        <Async loading={list.loading && !list.data} error={list.error} hasData={!!list.data} onRetry={list.retry}>
          {(list.data ?? []).length === 0
            ? <EmptyState title={status === 'OPEN_ANY' ? 'No open tickets' : 'No closed tickets yet'} hint={status === 'OPEN_ANY' ? 'Everything is answered. Raise a ticket whenever you need us.' : 'Closed tickets show up here.'} />
            : <ul className="help-ticket-list">
                <li className="help-t-head" aria-hidden="true"><span>Ticket</span><span>Subject</span><span>Priority</span><span>Status</span><span>Last update</span><span /></li>
                {(list.data ?? []).map((t) => { const by = who(t.raised_by); return <li key={t.id}>
                  <button type="button" onClick={() => nav(`/help/tickets/${encodeId(t.id)}`)}>
                    <span className="tag-code">{t.number}</span>
                    <span className="help-t-subject"><b>{t.subject}</b><span className="small muted">{t.category_label}{by ? ` · by ${by}` : ''}</span></span>
                    <span className={`help-prio p-${t.priority.toLowerCase()}`}>{prioLabel(t.priority)}</span>
                    <span className="help-t-status"><SupportStatusChip status={t.status} label={t.status_label} />{t.is_overdue && <span className="help-overdue">Overdue</span>}</span>
                    <span className="small muted help-t-when">{fmtDateTime(t.last_activity_at ?? t.created_at)}</span>
                    <ChevronRight size={16} className="help-t-go" />
                  </button>
                </li>; })}
              </ul>}
          <ServerPager pagination={pagination} page={page} onPage={setPage} noun="tickets" />
        </Async>
      </div>
    ))}

    {raise && opts.data && <NewTicketDialog options={opts.data} subject={raiseSubject} onClose={() => setRaise(false)} onDone={(id) => { setRaise(false); nav(`/help/tickets/${encodeId(id)}`); }} />}
  </div>;
}
