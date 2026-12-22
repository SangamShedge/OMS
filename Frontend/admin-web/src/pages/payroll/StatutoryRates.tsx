import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Async } from '../../components/EmptyState';
import { DateField } from '../../components/Field';
import { Banner, Card, PageHeader } from '../../components/Page';
import { ToneBadge } from '../../components/Badge';
import { apiDate, fmtDate, fmtInr } from '../../core/format';
import { useApi } from '../../core/useApi';
import * as svc from '../../services/payroll';
import { usePayslipMode } from './usePayslipMode';

/** Batch 52: PT slabs can differ by gender (blank = everyone). */
const GENDER_LABEL: Record<string, string> = { '': 'Everyone', MALE: 'Men', FEMALE: 'Women' };

const NAMES: Record<string, string> = {
  PF_EMPLOYEE: 'PF (employee)', PF_EMPLOYER: 'PF (employer)', EPS: 'Pension (EPS)', EDLI: 'EDLI',
  ESI_EMPLOYEE: 'ESI (employee)', ESI_EMPLOYER: 'ESI (employer)', LWF_EMPLOYEE: 'LWF (employee)', LWF_EMPLOYER: 'LWF (employer)',
};

/** Statutory rates in effect (batch 29): read-only, with a date picker. */
export default function StatutoryRates() {
  const [date, setDate] = useState(apiDate(new Date()));
  const { isSimple } = usePayslipMode();
  const d = useApi(() => svc.statutoryEffective(date || undefined), [date]);
  const x = d.data;
  return <div className="page stack">
    <PageHeader title="Statutory rates in effect" subtitle="The PF, ESI, LWF rates and PT slabs payroll uses for your organization on a date. Rates are set by the platform unless your organization overrides them." />
    {isSimple && <Banner kind="warn">Your organization is in <b>Simple</b> payslip mode, so PF, ESI, PT and LWF rates below are not applied during payroll. Switch to <b>Full</b> in <Link to="/payroll/settings">Payroll settings</Link> to use them.</Banner>}
    <Card><div style={{ maxWidth: 240 }}><DateField label="As of" value={date} onChange={setDate} disabled={isSimple} /></div></Card>
    <Async loading={d.loading} error={d.error} hasData={!!x} onRetry={d.retry}>
      {x && <>
        <Card><div className="row">
          {(['pf', 'esi', 'pt', 'lwf', 'tds'] as const).map((k) => <ToneBadge key={k} tone={x.applies[k] ? 'good' : 'neutral'}>{k.toUpperCase()} {x.applies[k] ? 'applies' : 'off'}</ToneBadge>)}
        </div></Card>
        <Card flush><div className="table-wrap"><table className="table">
          <thead><tr><th>Component</th><th>Rate</th><th>Wage ceiling</th><th>Based on</th><th>From</th><th>To</th><th>Set by</th></tr></thead>
          <tbody>{x.rates.map((r) => <tr key={r.component_code}>
            <td><b>{NAMES[r.component_code] ?? r.component_code}</b>{r.notification_reference && <div className="small muted">{r.notification_reference}</div>}</td>
            <td>{r.rate != null ? `${Number(r.rate)}%` : '—'}</td>
            <td>{r.wage_ceiling != null ? fmtInr(r.wage_ceiling) : '—'}</td>
            <td className="small">{r.calculation_base ? r.calculation_base.replace(/_/g, ' ').toLowerCase() : '—'}</td>
            <td>{fmtDate(r.effective_from)}</td><td>{r.effective_to ? fmtDate(r.effective_to) : 'Open'}</td>
            <td className="small">{r.set_by === 'organization' ? 'Your organization' : r.set_by === 'platform' ? 'Platform' : '—'}</td>
          </tr>)}</tbody>
        </table></div></Card>
        <Card flush>
          <div style={{ padding: '14px 16px 0' }}><h2 style={{ fontSize: 16, margin: 0 }}>Professional tax slabs</h2>
            {x.pt_default_state && <div className="small muted">Default state: {x.pt_default_state}</div>}</div>
          {x.pt_slabs.length === 0 ? <div className="muted small" style={{ padding: 16 }}>No PT slabs apply on this date.</div> :
            <div className="table-wrap"><table className="table">
              <thead><tr><th>State</th><th>Applies to</th><th>Monthly income</th><th>PT</th><th>From</th></tr></thead>
              <tbody>{x.pt_slabs.map((s, i) => <tr key={i}>
                <td>{s.state ?? '—'}</td>
                <td>{GENDER_LABEL[s.gender ?? ''] ?? 'Everyone'}</td>
                <td>{fmtInr(s.income_from)} – {s.income_to != null ? fmtInr(s.income_to) : 'and above'}{s.february_override && <div className="small muted">February</div>}</td>
                <td>{s.amount != null ? fmtInr(s.amount) : '—'}{Number(s.additional_amount) > 0 && <span className="small muted"> + {fmtInr(s.additional_amount)}</span>}</td>
                <td>{fmtDate(s.effective_from)}</td>
              </tr>)}</tbody>
            </table></div>}
          {x.pt_slabs.some((s) => s.gender) && <div className="small muted" style={{ padding: '10px 16px 14px' }}>Where a state has separate slabs for men and women, each employee is taxed by the gender on their profile. Everyone else uses the “Everyone” slabs.</div>}
        </Card>
      </>}
    </Async>
  </div>;
}
