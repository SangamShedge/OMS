import { useEffect, useRef, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { ChevronDown, ChevronRight, Search, House, KeyRound, LogOut, ShieldCheck, ShieldOff, Menu as MenuIcon, Palette, User, CreditCard, Settings, LifeBuoy, MessageSquarePlus } from 'lucide-react';
import { MENU } from '../config/menu';
import { useAuth } from '../core/auth';
import { useConfirm } from './ConfirmDialog';
import { useToast } from './Toast';
import { Avatar } from './Avatar';
import { NotificationBell } from './NotificationBell';
import { ApprovalsBadge } from './ApprovalsBadge';
import { openSearch } from './CommandPalette';
import { OrganizationSwitcher } from './OrganizationSwitcher';

export function Topbar({ onMenu }: { onMenu: () => void }) {
  const { profile, logout, logoutAll, canAny } = useAuth();
  const companyAdmin = !!profile?.is_org_owner || canAny(['settings.manage']);
  const confirm = useConfirm();
  const toast = useToast();
  const [signingOut, setSigningOut] = useState(false);
  const nav = useNavigate();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [open]);

  // longest matching menu path wins, so /payroll/runs/x says "Pay runs", not "Overview"
  const hit = MENU.flatMap((g) => g.items.map((i) => ({ ...i, group: g.title, hidden: g.hidden }))).filter((i) => pathname === i.path || pathname.startsWith(i.path + '/')).sort((a, b) => b.path.length - a.path.length)[0];
  const title = hit?.label ?? '';
  const crumb = hit && !hit.hidden && hit.group !== hit.label && hit.group !== 'Home' ? hit.group : '';
  const name = profile ? `${profile.first_name} ${profile.last_name}`.trim() || profile.username : '';
  const go = (p: string) => { setOpen(false); nav(p); };
  const mayContact = !!profile?.is_org_owner || canAny(['support.raise', 'support.view_all']); // raise a platform support ticket

  async function signOut(all = false) {
    if (signingOut) return;
    setSigningOut(true);
    try {
      if (!all) { await logout(); return; }
      if (await confirm({
        title: 'Log out of all devices',
        message: 'This ends your sessions on all devices. Existing access may continue until its token expires.',
        confirmText: 'Log out of all devices', danger: true,
      })) {
        const result = await logoutAll();
        if (!result.ok) toast.result(result);
      }
    } finally { setSigningOut(false); }
  }

  return (
    <header className="topbar">
      <button className="icon-btn menu-btn" aria-label="Open menu" onClick={onMenu}><MenuIcon size={20} /></button>
      <NavLink to="/dashboard" end className="icon-btn home-link" title="Home" aria-label="Home"><House size={19} aria-hidden="true" /><img className="mobile-brand-mark" src="/brand/mo-mark.webp" alt="" /></NavLink>
      <div className="title">{crumb && <span className="crumb">{crumb}<ChevronRight size={14} className="crumb-sep" aria-hidden="true" /></span>}<span className="topbar-page-name">{title}</span></div>
      <div className="topbar-spacer" />
      <button type="button" className="top-search" onClick={openSearch} aria-label="Search everything"><Search size={16} aria-hidden="true" /><span>Search</span></button>
      <div className="top-group">
      <OrganizationSwitcher />
      <ApprovalsBadge />
      <NotificationBell />
      </div>
      <div className="menu-anchor" ref={box}>
        <button className="user-btn" aria-label="Account menu" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}>
          <Avatar name={name || '?'} src={profile?.profile_photo} size={32} />
          <span className="who"><b>{name}</b><span>{profile?.is_org_owner ? 'Owner' : profile?.access_role?.name ?? (profile?.account_role ? profile.account_role.charAt(0).toUpperCase() + profile.account_role.slice(1).toLowerCase() : '')}</span></span>
          <ChevronDown size={14} className="user-caret" aria-hidden="true" />
        </button>
        {open && (
          <div className="menu account-menu" role="menu" aria-label="Account">
            <div className="account-menu-heading"><Avatar name={name || '?'} src={profile?.profile_photo} size={32} /><b>{name}</b></div>
            <button role="menuitem" onClick={() => go('/profile')}><User size={16} />My profile</button>
            <button role="menuitem" onClick={() => go('/change-password')}><KeyRound size={16} />Change password</button>
            <button role="menuitem" onClick={() => go('/security')}><ShieldCheck size={16} />My security &amp; 2FA</button>
            <button role="menuitem" onClick={() => go('/appearance')}><Palette size={16} />Appearance</button>
            {companyAdmin && <>
              <div className="account-menu-separator" role="separator" />
              <button role="menuitem" onClick={() => go('/settings/plan')}><CreditCard size={16} />Plan &amp; billing</button>
              <button role="menuitem" onClick={() => go('/settings')}><Settings size={16} />All settings</button>
            </>}
            <div className="account-menu-separator" role="separator" />
            <button role="menuitem" onClick={() => go('/help')}><LifeBuoy size={16} />Help &amp; answers</button>
            {mayContact && <button role="menuitem" onClick={() => go('/help?new=1')}><MessageSquarePlus size={16} />Contact support</button>}
            <div className="account-menu-separator" role="separator" />
            <button role="menuitem" disabled={signingOut} onClick={() => void signOut()}><LogOut size={16} />Log out</button>
            <button role="menuitem" className="danger" disabled={signingOut} onClick={() => void signOut(true)}><ShieldOff size={16} />Log out of all devices</button>
          </div>
        )}
      </div>
    </header>
  );
}
