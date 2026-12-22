import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { ChevronRight, LogOut, Menu, Search, UserRound } from 'lucide-react';
import { useAuth } from '../core/auth';
import { fullName } from '../core/format';
import { Avatar } from '../components/ui';
import * as api from '../services/api';
import { NAV, titleFor } from './nav';

export default function Shell() {
  const { profile, signOut } = useAuth();
  const loc = useLocation();
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  const [menu, setMenu] = useState(false);
  const [openTickets, setOpenTickets] = useState(0);
  const [q, setQ] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLDivElement>(null);

  const navItems = [
    ...NAV.flatMap((g) => g.items.map((i) => ({ to: i.to, label: i.label, group: g.group || 'Main' }))),
    { to: '/profile', label: 'My Profile', group: 'Account' },
  ];
  const matches = q.trim()
    ? navItems.filter((i) => `${i.label} ${i.group}`.toLowerCase().includes(q.trim().toLowerCase()))
    : navItems;

  useEffect(() => { setOpen(false); setMenu(false); setSearchOpen(false); setQ(''); window.scrollTo(0, 0); }, [loc.pathname]);
  useEffect(() => {
    const load = () => api.supportSummary().then((r) => r.ok && r.data && setOpenTickets(r.data.open));
    load();
    const t = setInterval(load, 120000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    if (!menu && !searchOpen) return;
    const close = (e: MouseEvent) => {
      if (menu && !menuRef.current?.contains(e.target as Node)) setMenu(false);
      if (searchOpen && !searchRef.current?.contains(e.target as Node)) setSearchOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [menu, searchOpen]);

  const name = fullName(profile);
  const logout = async () => { await signOut(); nav('/login'); };

  return (
    <div className={`shell ${open ? 'open' : ''}`}>
      <aside className="sidebar">
        <div className="brand">
          <img src="/brand/mo-mark.webp" alt="" />
          <div><b>My Office</b><small>Platform Console</small></div>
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
          <NavLink to="/profile" className="side-user">
            <Avatar name={name} src={profile?.profile_photo} />
            <span className="meta"><b>{name}</b><small>Super Admin</small></span>
          </NavLink>
        </div>
      </aside>
      <div className="backdrop" onClick={() => setOpen(false)} />
      <div className="main">
        <header className="topbar">
          <button className="btn ghost icon menu-btn" onClick={() => setOpen(true)} aria-label="Menu"><Menu /></button>
          <div className="crumbs">Platform <ChevronRight size={14} /> <b>{titleFor(loc.pathname)}</b></div>
          <div className="grow" />
          <div className="relative" ref={searchRef} style={{ width: 240, maxWidth: '40vw' }}>
            <div className="input-wrap">
              <Search size={15} />
              <input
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
          <div className="relative" ref={menuRef}>
            <button className="btn ghost" onClick={() => setMenu((m) => !m)} style={{ paddingLeft: 6 }}>
              <Avatar name={name} src={profile?.profile_photo} />
            </button>
            {menu && (
              <div className="menu-pop">
                <div style={{ padding: '8px 10px 10px' }}>
                  <b>{name}</b>
                  <div className="cell-sub">{profile?.email}</div>
                </div>
                <NavLink to="/profile"><UserRound />My Profile</NavLink>
                <button onClick={logout}><LogOut />Sign Out</button>
              </div>
            )}
          </div>
        </header>
        <main className="content"><Outlet /></main>
      </div>
    </div>
  );
}
