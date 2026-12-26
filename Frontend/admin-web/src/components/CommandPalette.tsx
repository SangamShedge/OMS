import { useCanOpen } from '../core/canOpen';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { BarChart3, CornerDownLeft, Search, UserRound, X } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useNav } from '../core/useNav';
import { useSettingsHub } from '../core/useSettingsHub';
import { useAuth } from '../core/auth';
import { useApi } from '../core/useApi';
import { useReportCatalog } from '../core/reportCatalog';
import { encodeId } from '../core/idcode';
import * as employees from '../services/employees';
import { ACTIONS } from '../config/searchActions';

export const OPEN_SEARCH = 'om:search';
export const openSearch = () => window.dispatchEvent(new Event(OPEN_SEARCH));

interface Hit { key: string; title: string; where: string; text?: string; to: string; Icon: LucideIcon; kind: 'Page' | 'Setting' | 'Action' | 'Report' | 'Employee'; score: number }
const RECENT = 'om_recent_search';
const norm = (s: string) => s.toLowerCase();

/** Search everything: pages, settings, reports, quick actions and people. Ctrl/Cmd+K or "/" opens it. Each result says where it lives. */
export function CommandPalette() {
  const nav = useNavigate();
  const { modules } = useNav();
  const hub = useSettingsHub();
  const { canAny, can } = useAuth(); const canOpen = useCanOpen();
  const { reports } = useReportCatalog();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [cur, setCur] = useState(0);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const show = () => { setQ(''); setCur(0); setOpen(true); };
    const key = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      const typing = !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); show(); }
      else if (e.key === '/' && !typing) { e.preventDefault(); show(); }
    };
    window.addEventListener(OPEN_SEARCH, show); window.addEventListener('keydown', key);
    return () => { window.removeEventListener(OPEN_SEARCH, show); window.removeEventListener('keydown', key); };
  }, []);
  useEffect(() => { if (open) setTimeout(() => input.current?.focus(), 30); }, [open]);

  const all = useMemo<Hit[]>(() => {
    const out: Hit[] = [];
    modules.forEach((m) => {
      m.entries.forEach((en) => en.tabs.forEach((t) => out.push({ key: `p${t.path}`, title: t.label === en.label ? t.label : `${en.label}: ${t.label}`, where: `${m.title} › ${en.label}`, to: t.path, Icon: en.icon, kind: 'Page', score: 0 })));
      m.settings.forEach((s) => out.push({ key: `s${s.path}`, title: s.label, where: `${m.title} › Settings`, to: s.path, Icon: s.icon, kind: 'Setting', score: 0 }));
    });
    hub.areas.forEach((a) => a.cards.forEach((c) => { const ex = out.find((o) => o.to === c.path); if (ex) { ex.text = `${c.text} ${c.keywords}`; if (ex.kind === 'Setting') ex.where = `Settings › ${a.title}`; } else out.push({ key: `h${c.path}`, title: c.label, where: `Settings › ${a.title}`, text: `${c.text} ${c.keywords}`, to: c.path, Icon: c.icon, kind: 'Setting', score: 0 }); }));
    // an action that opens a page already listed only adds its search words to that row, so each page shows once
    ACTIONS.filter((a) => canAny(a.anyOf) && canOpen(a.to)).forEach((a) => {
      const ex = out.find((o) => o.to === a.to);
      if (ex) { ex.text = `${ex.text ?? ''} ${a.title} ${a.keywords}`; return; }
      out.push({ key: `a${a.to}${a.title}`, title: a.title, where: a.where, text: a.keywords, to: a.to, Icon: a.icon, kind: 'Action', score: 0 });
    });
    reports.forEach((r) => out.push({ key: `r${r.key}`, title: r.title ?? r.key, where: 'Home › Reports', text: r.group ?? '', to: `/reports/${r.key}`, Icon: BarChart3, kind: 'Report', score: 0 }));
    return out;
  }, [modules, hub.areas, reports, canAny, canOpen]);

  const query = norm(q.trim());
  const canPeople = can('employee.view_all') || can('employee.view_team');
  const people = useApi(() => (open && canPeople && query.length >= 2 ? employees.employeeList({ scope: 'all', search: q.trim(), page: 1, page_size: 5 }) : Promise.resolve({ ok: true, status: 200, message: '', data: null, errors: {}, raw: {} })), [open, query]);

  const hits = useMemo<Hit[]>(() => {
    if (!query) return [];
    const words = query.split(/\s+/);
    const scored = all.map((h) => {
      const title = norm(h.title); const rest = norm(`${h.where} ${h.text ?? ''}`);
      let s = 0;
      for (const w of words) {
        if (title.startsWith(w)) s += 6; else if (title.includes(` ${w}`)) s += 4; else if (title.includes(w)) s += 3; else if (rest.includes(w)) s += 1; else return { ...h, score: 0 };
      }
      return { ...h, score: s + (h.kind === 'Page' ? 0.5 : 0) };
    }).filter((h) => h.score > 0).sort((a, b) => b.score - a.score).slice(0, 12);
    const ppl: Hit[] = (people.data?.items ?? []).map((e) => ({ key: `e${e.id}`, title: e.full_name, where: `People › Employees · ${e.employee_code}`, to: `/employees/${encodeId(e.id)}`, Icon: UserRound, kind: 'Employee', score: 1 }));
    return [...scored, ...ppl];
  }, [query, all, people.data]);
  const recent = useMemo<Hit[]>(() => {
    try { const keys: string[] = JSON.parse(localStorage.getItem(RECENT) ?? '[]'); return keys.map((k) => all.find((h) => h.key === k)).filter(Boolean) as Hit[]; } catch { return []; }
  }, [open, all]);
  const list = query ? hits : recent.length ? recent : all.filter((h) => h.kind === 'Action').slice(0, 6);
  useEffect(() => { setCur(0); }, [query]);

  function go(h: Hit) {
    try { const keys: string[] = JSON.parse(localStorage.getItem(RECENT) ?? '[]'); localStorage.setItem(RECENT, JSON.stringify([h.key, ...keys.filter((k) => k !== h.key)].slice(0, 5))); } catch { /* ignore */ }
    setOpen(false); nav(h.to);
  }
  function onKey(e: React.KeyboardEvent) {
    if (e.key === 'Escape') { setOpen(false); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); setCur((c) => Math.min(c + 1, list.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setCur((c) => Math.max(c - 1, 0)); }
    else if (e.key === 'Enter' && list[cur]) { e.preventDefault(); go(list[cur]); }
  }
  useEffect(() => { document.querySelector('.cp-item.on')?.scrollIntoView({ block: 'nearest' }); }, [cur]);
  if (!open) return null;
  return createPortal(
    <div className="cp-back" onMouseDown={() => setOpen(false)}>
      <div className="cp" role="dialog" aria-modal="true" aria-label="Search" onMouseDown={(e) => e.stopPropagation()} onKeyDown={onKey}>
        <div className="cp-input"><Search size={18} aria-hidden="true" />
          <input ref={input} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search pages, settings, reports, people…" aria-label="Search" />
          {q && <button type="button" className="cp-x" onClick={() => { setQ(''); input.current?.focus(); }}>Clear</button>}
          <button type="button" className="icon-btn" aria-label="Close search" onClick={() => setOpen(false)}><X size={18} /></button></div>
        <div className="cp-list" role="listbox">
          {!query && <div className="cp-label">{recent.length ? 'Recent' : 'Quick actions'}</div>}
          {query && list.length === 0 && <div className="cp-empty">No results for “{q.trim()}”. Try another word, for example “leave”, “payslip” or “shift”.</div>}
          {list.map((h, i) => (
            <button key={h.key} type="button" role="option" aria-selected={i === cur} className={`cp-item ${i === cur ? 'on' : ''}`} onMouseMove={() => setCur(i)} onClick={() => go(h)}>
              <span className="cp-ico"><h.Icon size={17} /></span>
              <span className="cp-main"><b>{h.title}</b><i>{h.where}</i></span>
              <span className="cp-kind">{h.kind}</span>
              {i === cur && <CornerDownLeft size={14} className="cp-enter" aria-hidden="true" />}
            </button>
          ))}
        </div>
      </div>
    </div>, document.body);
}
