import { Suspense, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { SideNav } from './SideNav';
import { Sidebar } from './Sidebar';
import { useTheme } from '../core/theme';
import { TabStrip } from './TabStrip';
import { CommandPalette } from './CommandPalette';
import { Topbar } from './Topbar';
import { PageBoundary } from './PageBoundary';
import { TempPasswordBanner } from './TempPasswordBanner';
import { Skeleton } from './EmptyState';

const PageLoading = () => <div className="card" aria-busy="true" aria-label="Loading page"><Skeleton lines={6} /></div>;

export function AppShell({ children }: { children: ReactNode }) {
  const { navStyle } = useTheme();
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const [wide, setWide] = useState(() => window.innerWidth > 900);
  useEffect(() => { const h = () => setWide(window.innerWidth > 900); window.addEventListener('resize', h); return () => window.removeEventListener('resize', h); }, []);
  const [mini, setMini] = useState(() => { try { return window.localStorage.getItem('om_side') === 'mini'; } catch { return false; } });
  const [chatOpen, setChatOpen] = useState(false);
  useEffect(() => {
    const update = () => setChatOpen(document.documentElement.dataset.projectChat === 'open');
    window.addEventListener('project-chat-visibility', update);
    update();
    return () => window.removeEventListener('project-chat-visibility', update);
  }, []);
  useEffect(() => {
    document.documentElement.dataset.side = mini || chatOpen ? 'mini' : 'full';
  }, [mini, chatOpen]);
  useEffect(() => { try { window.localStorage.setItem('om_side', mini ? 'mini' : 'full'); } catch { /* ignore */ } }, [mini]);
  useEffect(() => { setOpen(false); window.scrollTo(0, 0); }, [pathname]);
  return (
    <div className="shell">
      <CommandPalette />
      {navStyle === 'expanded'
        ? <Sidebar open={open} onNavigate={() => setOpen(false)} mini={(mini || chatOpen) && wide} onToggleMini={() => setMini((v) => !v)} />
        : <SideNav open={open} onNavigate={() => setOpen(false)} mini={(mini || chatOpen) && wide} mobile={!wide} onToggleMini={() => setMini((v) => !v)} />}
      <div className={`backdrop ${open ? 'open' : ''}`} onClick={() => setOpen(false)} />
      <div className="main">
        <Topbar onMenu={() => setOpen(true)} />
        <main className="content" key={pathname}><div className="page"><TempPasswordBanner /><TabStrip /><PageBoundary key={pathname}><Suspense fallback={<PageLoading />}>{children}</Suspense></PageBoundary></div></main>
      </div>
    </div>
  );
}
