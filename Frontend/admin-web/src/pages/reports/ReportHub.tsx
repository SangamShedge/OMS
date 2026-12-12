import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, BarChart3, Search } from 'lucide-react';
import { Card } from '../../components/Page';
import { EmptyState } from '../../components/EmptyState';
import { useReportCatalog } from '../../core/reportCatalog';
import { PRESETS, reportIcon } from './reportMeta';
import './reports.css';

/** What each report is for, in one line. Unknown (new) reports simply show their group name. */
const BLURB: Record<string, string> = {
  attendance: 'Daily and monthly attendance, late comers, absences.',
  leave: 'Leave requests and balances by employee.',
  payroll: 'Pay run results, deductions and payment status.',
  recruitment: 'Applicants, hiring funnel and onboarding.',
  employees: 'Headcount, joiners, exits and remote staff.',
  expenses: 'Company expenses and reimbursement claims.',
  receivables: 'Project invoices, payments received and overdue amounts.',
  projects: 'Project and task progress, workload per person.',
  helpdesk: 'Tickets by category, status and assignee.',
  assets: 'Asset register, who holds what, and issue and return history.',
  worklog: 'Work entries, verification status, and hours by employee.',
  visitors: 'Visit log and visits by host, purpose or day.',
};

/** Reports are shown under four plain headings (the backend's own group names are only a fallback for new reports). */
const AREA: Record<string, string> = {
  attendance: 'People', leave: 'People', employees: 'People', recruitment: 'People',
  payroll: 'Finance', expenses: 'Finance', receivables: 'Finance',
  worklog: 'Work', projects: 'Work', helpdesk: 'Work',
  assets: 'Office', visitors: 'Office',
};
const ORDER = ['People', 'Finance', 'Work', 'Office'];

/** One page that lists every report the user may open. The sidebar has a single "Reports" item that leads here. */
export default function ReportHub() {
  const { reports, loading } = useReportCatalog();
  const [q, setQ] = useState('');
  const groups = useMemo(() => {
    const t = q.trim().toLowerCase();
    const list = reports.filter((r) => !t || r.title.toLowerCase().includes(t) || r.group.toLowerCase().includes(t));
    const m = new Map<string, typeof list>();
    list.forEach((r) => { const g = AREA[r.key] ?? r.group; m.set(g, [...(m.get(g) ?? []), r]); });
    return [...m.entries()].sort((a, b) => (ORDER.indexOf(a[0]) + 1 || 99) - (ORDER.indexOf(b[0]) + 1 || 99));
  }, [reports, q]);

  const total = reports.length;
  return (
    <div className="page rep-page rep-hub">
      <div className="hub-hero">
        <div className="hub-text">
          <span className="hub-eyebrow"><BarChart3 size={14} /> Insights</span>
          <h1>Reports</h1>
          <p>Pick a report, narrow it with filters, and download it as Excel.</p>
          {total > 0 && <span className="hub-count"><b>{total}</b> report{total === 1 ? '' : 's'} available to you</span>}
        </div>
        {total > 6 && (
          <div className="hub-search"><Search size={17} /><input placeholder="Search reports" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search reports" /></div>
        )}
      </div>
      {loading && total === 0 && <div className="muted">Loading…</div>}
      {!loading && groups.length === 0 && <Card><EmptyState title="No reports" hint={q ? 'Nothing matches your search.' : 'You do not have access to any report.'} /></Card>}
      {groups.map(([group, list], gi) => (
        <section key={group} className={`hub-group tone-${gi % 2}`}>
          <h3 className="rep-group"><span>{group}</span><em>{list.length}</em></h3>
          <div className="rep-cards">
            {list.map((r) => { const Ic = reportIcon(r.key); const quick = (PRESETS[r.key] ?? []).filter((p) => Object.keys(p.values).every((k) => r.filters.some((f) => f.key === k))).slice(0, 2); return (
              <div key={r.key} className="rep-card">
                <Link to={`/reports/${r.key}`} className="rep-card-main">
                  <span className="rep-ic"><Ic size={22} /></span>
                  <span className="rep-txt"><b>{r.title}</b><span className="rep-blurb">{BLURB[r.key] ?? group}</span></span>
                  <ArrowUpRight size={18} className="rep-go" />
                </Link>
                {quick.length > 0 && <div className="rep-quick"><span>Quick views</span>{quick.map((p) => (
                  <Link key={p.label} className="chip" to={`/reports/${r.key}?${new URLSearchParams(Object.entries(p.values).map(([k, v]) => [k, String(v)])).toString()}`}>{p.label}</Link>))}</div>}
              </div>
            ); })}
          </div>
        </section>
      ))}
    </div>
  );
}
