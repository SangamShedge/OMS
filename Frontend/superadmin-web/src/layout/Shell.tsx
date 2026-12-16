import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { ChevronRight, LogOut, Menu, UserRound } from 'lucide-react';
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
  const [pendingRequests, setPendingRequests] = useState(0);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => { setOpen(false); setMenu(false); window.scrollTo(0, 0); }, [loc.pathname]);
  useEffect(() => {
    const load = () => {
      api.supportSummary().then((r) => r.ok && r.data && setOpenTickets(r.data.open));
      api.statusRequests({ status: 'PENDING' }).then((r) => r.ok && setPendingRequests(r.data?.length ?? 0));
    };
    load();
    const t = setInterval(load, 120000);
    window.addEventListener('sa:requests', load);
    return () => { clearInterval(t); window.removeEventListener('sa:requests', load); };
  }, []);
  useEffect(() => {
    if (!menu) return;
    const close = (e: MouseEvent) => { if (!menuRef.current?.contains(e.target as Node)) setMenu(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [menu]);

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
                  {i.badge === 'requests' && pendingRequests > 0 && <span className="count">{pendingRequests > 99 ? '99+' : pendingRequests}</span>}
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
