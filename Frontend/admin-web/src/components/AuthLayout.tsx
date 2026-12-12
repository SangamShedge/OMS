import type { ReactNode } from 'react';
import { CalendarDays, ShieldCheck, Users, Wallet } from 'lucide-react';
import '../pages/auth/auth.css';

export function AuthLayout({ title, lead, children, compact = false }: { title: string; lead?: string; children: ReactNode; compact?: boolean }) {
  return (
    <main className="auth">
      <div className="auth-backdrop" aria-hidden="true" />
      <div className="auth-geometry" aria-hidden="true">
        <i /><i /><i /><i /><i /><i />
      </div>
      <div className={`auth-shell${compact ? ' auth-shell-compact' : ''}`}>
        {!compact && <aside className="auth-overview">
          <div className="auth-ribbon" aria-hidden="true" />
          <div className="auth-brand"><img src="/brand/mo-mark.webp" alt="" /><b>My Office <span>HRMS</span></b></div>
          <div className="auth-overview-content">
            <h2>People operations, in one place.</h2>
            <ul>
              <li><Users size={19} aria-hidden="true" /> People and onboarding</li>
              <li><CalendarDays size={19} aria-hidden="true" /> Attendance and shifts</li>
              <li><Wallet size={19} aria-hidden="true" /> Payroll and leave</li>
            </ul>
          </div>
          <span className="auth-domain">myofficehrms.com</span>
        </aside>}
        <section className="auth-card">
          <div className="auth-brand auth-mobile-brand"><img src="/brand/mo-mark.webp" alt="" /><b>My Office <span>HRMS</span></b></div>
          <h1>{title}</h1>
          {lead && <p className="lead">{lead}</p>}
          <div className="auth-fields">{children}</div>
          {!compact && <div className="auth-foot"><ShieldCheck size={15} aria-hidden="true" /> Secure sign-in</div>}
        </section>
      </div>
    </main>
  );
}
