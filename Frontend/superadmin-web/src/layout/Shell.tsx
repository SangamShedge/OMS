import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, ChevronRight, LogOut, Menu, Search, Settings2, ShieldCheck, UserRound, X } from 'lucide-react';
import { useAuth } from '../core/auth';
import { ago, fullName } from '../core/format';
import { Avatar } from '../components/ui';
import * as api from '../services/api';
import { NAV, titleFor } from './nav';
import { LeaveGuard, confirmLeave } from '../core/unsaved';

export default function Shell() {
  const { profile, signOut } = useAuth();
  const loc = useLocation();
  const rawNav = useNavigate();
  const nav = (to: string) => confirmLeave(() => rawNav(to));
  const [open, setOpen] = useState(false);
  const [menu, setMenu] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const [notifs, setNotifs] = useState<api.PlatformNotif[] | null>(null);
  const [openTickets, setOpenTickets] = useState(0);
  const [q, setQ] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [mSearch, setMSearch] = useState(false);
  const searchInput = useRef<HTMLInputElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);

  const navItems = [
    ...NAV.flatMap((g) => g.items.map((i) => ({ to: i.to, label: i.label, group: g.group || 'Main' }))),
    { to: '/account/profile', label: 'My Profile', group: 'Account' },
    { to: '/account/security', label: 'My Security (Password, 2-Step)', group: 'Account' },
  ];
  const matches = q.trim()
    ? navItems.filter((i) => `${i.label} ${i.group}`.toLowerCase().includes(q.trim().toLowerCase()))
    : navItems;

  useEffect(() => { setOpen(false); setMenu(false); setNotifOpen(false); setSearchOpen(false); setMSearch(false); setQ(''); window.scrollTo(0, 0); }, [loc.pathname, loc.search]);
  useEffect(() => {
    const load = () => {
      api.supportSummary().then((r) => r.ok && r.data && setOpenTickets(r.data.open));
      api.notifUnreadCount().then((r) => r.ok && r.data && setUnread(r.data.count ?? r.data.unread_count ?? 0));
    };
    load();
    const t = setInterval(load, 120000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    if (!menu && !searchOpen && !notifOpen) return;
    const close = (e: MouseEvent) => {
      if (menu && !menuRef.current?.contains(e.target as Node)) setMenu(false);
      if (searchOpen && !searchRef.current?.contains(e.target as Node)) { setSearchOpen(false); setMSearch(false); }
      if (notifOpen && !notifRef.current?.contains(e.target as Node)) setNotifOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [menu, searchOpen, notifOpen]);

  const openNotifs = () => {
    const next = !notifOpen;
    setNotifOpen(next);
    if (next) {
      api.notifList().then((r) => {
        if (!r.ok || !r.data) { setNotifs([]); return; }
        const list = Array.isArray(r.data) ? r.data : (r.data.notifications ?? []);
        setNotifs(Array.isArray(list) ? list : []);
        if (typeof r.data.unread_count === 'number') setUnread(r.data.unread_count);
      });
    }
  };
  const markRead = async (n: api.PlatformNotif) => {
    if (!n.is_read) {
      await api.notifMarkRead(n.id);
      setNotifs((prev) => (prev ?? []).map((x) => (x.id === n.id ? { ...x, is_read: true } : x)));
      setUnread((c) => Math.max(0, c - 1));
    }
  };
  const markAllRead = async () => {
    const r = await api.notifMarkAllRead();
    if (r.ok) {
      setNotifs((prev) => (prev ?? []).map((x) => ({ ...x, is_read: true })));
      setUnread(0);
    }
  };

  const name = fullName(profile);
  const logout = () => confirmLeave(async () => { await signOut(); rawNav('/login'); });

  return (
    <div className={`shell ${open ? 'open' : ''}`}>
      <aside className="sidebar">
        <div className="brand">
          <img src="/brand/mo-mark.webp" alt="" />
          <div><b>My Office <span className="hrms">HRMS</span></b><small>Platform Console</small></div>
        </div>
        <nav className="nav">
          {NAV.map((g) => (
            <div className="nav-group" key={g.group || 'top'}>
              {g.group && <span>{g.group}</span>}
              {g.items.map((i) => (
                <NavLink key={i.to} to={i.to} end={i.to === '/'}>
                  {i.icon}{i.label}
                  {i.badge === 'support' && openTickets > 0 && <span className="count">{openTickets > 99 ? '99+' : openTickets}</span>}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
        <div className="side-foot">
          <NavLink to="/account/profile" className="side-user">
            <Avatar name={name} src={profile?.profile_photo} />
            <span className="meta"><b>{name}</b><small>Super Admin</small></span>
          </NavLink>
        </div>
      </aside>
      <div className="backdrop" onClick={() => setOpen(false)} />
      <div className="main">
        <header className="topbar">
          <button className="btn ghost icon menu-btn" onClick={() => setOpen(true)} aria-label="Menu"><Menu /></button>
          <img className="top-mark" src="/brand/mo-mark.webp" alt="" />
          <div className="crumbs"><span className="lead">Platform <ChevronRight size={14} /></span> <b>{titleFor(loc.pathname)}</b></div>
          <div className="grow" />
          <button className="btn ghost icon search-toggle" aria-label="Search pages" onClick={() => { setMSearch(true); setSearchOpen(true); setTimeout(() => searchInput.current?.focus(), 30); }}><Search size={18} /></button>
          <div className={`relative top-search ${mSearch ? 'on' : ''}`} ref={searchRef}>
            <div className="input-wrap">
              <Search size={15} />
              <input
                ref={searchInput}
                className="input"
                placeholder="Search pages…"
                value={q}
                onFocus={() => setSearchOpen(true)}
                onChange={(e) => { setQ(e.target.value); setSearchOpen(true); }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && matches.length > 0) {
                    nav(matches[0].to);
                    setSearchOpen(false);
                    setQ('');
                  } else if (e.key === 'Escape') {
                    setSearchOpen(false);
                  }
                }}
                style={{ paddingTop: 6, paddingBottom: 6 }}
              />
              <button type="button" className="icon-btn search-close" aria-label="Close search" onClick={() => { setMSearch(false); setSearchOpen(false); setQ(''); }}><X size={16} /></button>
            </div>
            {searchOpen && (
              <div className="menu-pop" style={{ width: '100%', maxHeight: 300, overflowY: 'auto', right: 0 }}>
                {matches.length === 0 ? (
                  <div className="cell-sub" style={{ padding: '8px 10px' }}>No matching pages</div>
                ) : matches.map((m) => (
                  <button
                    key={m.to}
                    type="button"
                    onClick={() => { nav(m.to); setSearchOpen(false); setQ(''); }}
                    style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}
                  >
                    <span>{m.label}</span>
                    <small className="muted">{m.group}</small>
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="relative" ref={notifRef}>
            <button className="btn ghost icon" onClick={openNotifs} aria-label="Notifications" style={{ position: 'relative' }}>
              <Bell size={18} />
              {unread > 0 && (
                <span style={{
                  position: 'absolute', top: 2, right: 2, minWidth: 16, height: 16, padding: '0 4px',
                  borderRadius: 99, background: 'var(--red, #e5484d)', color: '#fff', fontSize: 10,
                  fontWeight: 700, display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                }}>{unread > 99 ? '99+' : unread}</span>
              )}
            </button>
            {notifOpen && (
              <div className="menu-pop notif-pop" style={{ padding: 0, overflow: 'hidden' }}>
                <div className="row between" style={{ padding: '10px 12px', borderBottom: '1px solid var(--border)', alignItems: 'center' }}>
                  <b>Notifications</b>
                  <div className="row gap-s">
                    {unread > 0 && (
                      <button type="button" className="btn ghost sm" onClick={markAllRead} title="Mark all read" style={{ padding: '2px 6px' }}>
                        <CheckCheck size={14} /> Read all
                      </button>
                    )}
                    <button type="button" className="btn ghost sm" onClick={() => { setNotifOpen(false); nav('/support?tab=settings'); }} title="Alert email settings" style={{ padding: '2px 6px' }}>
                      <Settings2 size={14} />
                    </button>
                  </div>
                </div>
                <div style={{ maxHeight: 340, overflowY: 'auto' }}>
                  {notifs === null ? (
                    <div className="cell-sub" style={{ padding: 14 }}>Loading…</div>
                  ) : notifs.length === 0 ? (
                    <div className="cell-sub" style={{ padding: 14 }}>No notifications yet.</div>
                  ) : notifs.map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => void markRead(n)}
                      style={{
                        display: 'block', width: '100%', textAlign: 'left', padding: '10px 12px',
                        borderBottom: '1px solid var(--border)', borderRadius: 0,
                        background: n.is_read ? 'transparent' : 'color-mix(in srgb, var(--accent, #2563eb) 8%, transparent)',
                      }}
                    >
                      <div style={{ fontWeight: n.is_read ? 500 : 700, fontSize: 13 }}>{n.title}</div>
                      {(n.message || n.body) && <div className="cell-sub" style={{ marginTop: 2, whiteSpace: 'normal' }}>{n.message || n.body}</div>}
                      <div className="cell-sub" style={{ marginTop: 4 }}>{ago(n.created_at)}</div>
                    </button>
                  ))}
                </div>
                <div style={{ borderTop: '1px solid var(--border)', padding: '6px' }}>
                  <button
                    type="button"
                    className="btn ghost sm"
                    style={{ width: '100%', justifyContent: 'center' }}
                    onClick={() => { setNotifOpen(false); nav('/notifications'); }}
                  >
                    View all notifications
                  </button>
                </div>
              </div>
            )}
          </div>
          <div className="relative" ref={menuRef}>
            <button className="btn ghost avatar-btn" onClick={() => setMenu((m) => !m)} aria-label="Account menu">
              <Avatar name={name} src={profile?.profile_photo} />
            </button>
            {menu && (
              <div className="menu-pop">
                <div style={{ padding: '8px 10px 10px' }}>
                  <b>{name}</b>
                  <div className="cell-sub">{profile?.email}</div>
                </div>
                <NavLink to="/account/profile"><UserRound />My Profile</NavLink>
                <NavLink to="/account/security"><ShieldCheck />Password & 2-Step</NavLink>
                <button onClick={logout}><LogOut />Sign Out</button>
              </div>
            )}
          </div>
        </header>
        <main className="content"><Outlet /></main>
        <LeaveGuard />
      </div>
    </div>
  );
}
