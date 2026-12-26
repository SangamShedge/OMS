import { useMemo, useState } from 'react';
import { Async } from '../../components/EmptyState';
import { SelectField, Toggle } from '../../components/Field';
import { Guide } from '../../components/Guide';
import { InfoTip } from '../../components/InfoTip';
import { Banner, Card, PageHeader } from '../../components/Page';
import { useToast } from '../../components/Toast';
import { APPROVAL_HELP } from '../../config/approvalHelp';
import { DEFAULT_ROLE_PERMISSIONS, permLabel } from '../../config/permissions';
import { fmtDateTime } from '../../core/format';
import { explain } from '../../core/helpers';
import { useApi } from '../../core/useApi';
import type { OrgChartView, Workflow } from '../../models/approvals';
import { accessRoleList } from '../../services/accounts';
import * as svc from '../../services/approvals';
import { HowApprovalsWork } from './HowApprovalsWork';
import './approvals-flows.css';

const levelLabel = (w: Workflow, n: number) =>
  n === 0 ? 'No approval needed' : n === 1 ? 'One approver' : w.maker_checker ? 'Maker-checker (2 people)' : `Two approvers (then ${w.final_approver ?? 'final approver'})`;

const HELP = APPROVAL_HELP;

/** Approval workflows (batches 28-31): 0 / 1 / 2 levels per module and "owner can approve every stage". */
export default function ApprovalWorkflows() {
  const toast = useToast();
  const list = useApi(() => svc.workflowList(), []);
  const roles = useApi(() => accessRoleList({ is_active: true }), []);
  const [busy, setBusy] = useState<string | null>(null);
  const [rows, setRows] = useState<Workflow[] | null>(null);
  const data = rows ?? list.data ?? [];

  /** permission code -> names of the access roles that include it (live roles, or the default roles if the list is not visible). */
  const rolesFor = useMemo(() => {
    const live = roles.data?.map((r) => [r.name, r.permission_codes] as const);
    const src = live && live.length ? live : Object.entries(DEFAULT_ROLE_PERMISSIONS);
    return (code: string) => src.filter(([, codes]) => codes.includes(code)).map(([n]) => n);
  }, [roles.data]);

  async function change(w: Workflow, f: { levels?: number; owner_override?: boolean }) {
    setBusy(w.module);
    const r = await svc.workflowSet(w.module, f);
    setBusy(null);
    if (!r.ok) { toast.err(explain(r)); return; }
    toast.result(r);
    if (r.data) setRows(r.data);
  }

  const who = (codes: string[], owner: boolean) => {
    const names = [...new Set(codes.flatMap(rolesFor))];
    return <div className="stack-xs">
      <div className="chip-row">
        {names.length ? names.map((n) => <span key={n} className="chip">{n}</span>) : <span className="muted">No role has this yet</span>}
        {owner && <span className="chip chip-muted">Owner</span>}
      </div>
      <div className="small muted">Anyone whose role can “{codes.map(permLabel).join('” or “')}”</div>
    </div>;
  };

  return <div className="page stack">
    <PageHeader title="Approval workflows" subtitle="Choose how many people must approve each kind of request, and who they are." />
    <Guide title="What these settings mean">
      <dl className="glossary">
        <dt>Number of approvers</dt><dd>{HELP.levels}</dd>
        <dt>Maker-checker</dt><dd>{HELP.makerChecker}</dd>
        <dt>Who approves</dt><dd>Approvers are picked by access role, not by name. To change who approves, open Access roles and turn the permission named here on or off for a role.</dd>
        <dt>Owner can approve every step</dt><dd>{HELP.owner}</dd>
        <dt>Requests already waiting</dt><dd>{HELP.inProgress}</dd>
      </dl>
    </Guide>
    <ManagerSettingsCard />
    {roles.error && <Banner kind="info">You can’t see the access role list, so the roles shown are the default ones.</Banner>}
    <Async loading={list.loading} error={list.error} hasData={!!list.data} onRetry={list.retry}>
      <Card flush><div className="table-wrap"><table className="table">
        <thead><tr>
          <th>Request type</th>
          <th>Approvers <InfoTip label="About the number of approvers">{HELP.levels}</InfoTip></th>
          <th>Who approves first <InfoTip label="About the first approver">{HELP.step1}</InfoTip></th>
          <th>Final approver <InfoTip label="About the final approver">{HELP.final}</InfoTip></th>
          <th>Owner can approve every step <InfoTip label="About the owner switch">{HELP.owner}</InfoTip></th>
          <th>Changed</th>
        </tr></thead>
        <tbody>{data.map((w) => {
          const allowed = w.allowed_levels ?? [1, 2];
          const ownerOn = w.owner_override !== false;
          return <tr key={w.module}>
            <td><b>{w.label}</b>{w.maker_checker && <div className="small muted">Maker-checker <InfoTip label="What is maker-checker?">{HELP.makerChecker}</InfoTip></div>}</td>
            <td><select className="select" aria-label={`${w.label} approval`} value={String(w.levels)} disabled={busy === w.module}
              onChange={(e) => void change(w, { levels: Number(e.target.value) })}>
              {allowed.map((n) => <option key={n} value={n}>{levelLabel(w, n)}</option>)}
            </select></td>
            <td className="small">{w.levels === 0 ? <span className="muted">Nobody, approved automatically</span>
              : w.maker_checker ? <><b>Maker</b>{who(w.stage1_permission, false)}</> : who(w.stage1_permission, ownerOn)}</td>
            <td className="small">{w.levels > 1 && w.final_permission
              ? <><b>{w.maker_checker ? 'Checker (a different person)' : w.final_approver}</b>{who([w.final_permission], ownerOn)}</>
              : <span className="muted">Not used with one approver</span>}</td>
            <td><Toggle label={ownerOn ? 'On' : 'Off'} checked={ownerOn} disabled={busy === w.module} onChange={(v) => void change(w, { owner_override: v })} /></td>
            <td className="small muted">{w.updated_at ? fmtDateTime(w.updated_at) : 'Default'}</td>
          </tr>;
        })}</tbody>
      </table></div></Card>
    </Async>
    <HowApprovalsWork />
    <div className="small muted">Gate pass approvers are the same setting as on the Gate pass settings page. {HELP.inProgress}</div>
  </div>;
}

const ORG_VIEW: { value: OrgChartView; label: string }[] = [
  { value: 'COMPANY', label: 'Whole company' }, { value: 'BRANCH', label: 'Their branch' }, { value: 'DEPARTMENT', label: 'Their department' },
  { value: 'LINE_AND_PEERS', label: 'Their line and peers' }, { value: 'MY_LINE', label: 'Only their reporting line' },
];
const ORG_VIEW_HINT: Record<OrgChartView, string> = {
  COMPANY: 'Everyone sees the whole company.', BRANCH: 'People in their own branch, plus their line.',
  DEPARTMENT: 'People in their own department, plus their line.', LINE_AND_PEERS: 'Their line plus colleagues with the same manager.',
  MY_LINE: 'Only their managers above and the people below them.',
};

/** Batch 32: reporting managers approve their own team's first step without an access role. */
function ManagerSettingsCard() {
  const toast = useToast();
  const q = useApi(() => svc.managerSettings(), []);
  const [busy, setBusy] = useState(false);
  const st = q.data;
  async function save(f: { enabled?: boolean; reach?: 'DIRECT' | 'ALL_LEVELS'; org_chart_employee_view?: OrgChartView }) {
    setBusy(true);
    const r = await svc.managerSettings(f);
    setBusy(false);
    if (!r.ok) { toast.err(explain(r)); return; }
    toast.result(r); q.reload();
  }
  if (q.error) return null;
  return <Card className="rm-card">
    <div className="rm-head">
      <div>
        <h3 style={{ margin: 0 }}>Reporting managers approve their team</h3>
        <div className="small muted">The person set in “Reports to” approves the first step of leave, comp-off, optional holidays, attendance corrections, shift swaps, gate passes, work diary and resignations. They don’t need an access role for it.</div>
      </div>
      {st && <Toggle label={st.enabled ? 'On' : 'Off'} checked={st.enabled} disabled={busy} onChange={(v) => void save({ enabled: v })}
        info="Managers never get second steps, money, reports, exports or settings. With two approvers, the manager does step one and HR (the final approver role) does step two. Employees with no manager go to HR or the owner, as before." />}
    </div>
    {st?.enabled && <div className="rm-reach" role="radiogroup" aria-label="Who counts as the team">
      {([['DIRECT', 'Direct reports only', 'People whose “Reports to” is the manager.'], ['ALL_LEVELS', 'Everyone below them', 'Direct reports, their reports, and so on down the chain.']] as const).map(([v, t, h]) =>
        <button key={v} type="button" role="radio" aria-checked={st.reach === v} disabled={busy} className={`rm-opt ${st.reach === v ? 'on' : ''}`} onClick={() => st.reach !== v && void save({ reach: v })}>
          <b>{t}</b><span>{h}</span>
        </button>)}
    </div>}
    {st?.org_chart_employee_view && (
      <div className="rm-orgview">
        <SelectField label="Employees can see in Team structure" allowEmpty={false} value={st.org_chart_employee_view} disabled={busy}
          onChange={(v) => v !== st.org_chart_employee_view && void save({ org_chart_employee_view: v as OrgChartView })}
          options={(st.org_chart_employee_view_choices?.length ? st.org_chart_employee_view_choices : ORG_VIEW).map((o) => ({ value: o.value, label: o.label }))}
          hint={ORG_VIEW_HINT[st.org_chart_employee_view]}
          info="For employees without “view all employees” access. Everyone always sees their own line up to the top and everyone below them. Admins and the owner always see the whole company. Other people's phone numbers and emails are hidden. Saved as soon as you choose." />
      </div>
    )}
    {st?.updated_at && <div className="small muted" style={{ marginTop: 8 }}>Last changed {fmtDateTime(st.updated_at)}</div>}
  </Card>;
}
