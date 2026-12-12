import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';

export function AppShell({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const [wide, setWide] = useState(() => window.innerWidth > 900);
  useEffect(() => { const h = () => setWide(window.innerWidth > 900); window.addEventListener('resize', h); return () => window.removeEventListener('resize', h); }, []);
  const [mini, setMini] = useState(() => { try { return window.localStorage.getItem('om_side') === 'mini'; } catch { return false; } });
  useEffect(() => { document.documentElement.dataset.side = mini ? 'mini' : 'full'; try { window.localStorage.setItem('om_side', mini ? 'mini' : 'full'); } catch { /* ignore */ } }, [mini]);
  useEffect(() => { setOpen(false); window.scrollTo(0, 0); }, [pathname]);
  return (
    <div className="shell">
      <Sidebar open={open} onNavigate={() => setOpen(false)} mini={mini && wide} onToggleMini={() => setMini((v) => !v)} />
      <div className={`backdrop ${open ? 'open' : ''}`} onClick={() => setOpen(false)} />
      <div className="main">
        <Topbar onMenu={() => setOpen(true)} />
        <main className="content" key={pathname}><div className="page">{children}</div></main>
      </div>
    </div>
  );
}
