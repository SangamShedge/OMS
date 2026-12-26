import { EP } from '../config/api';
import { post } from '../core/http';
import type { ApprovalModule, InboxDetail, InboxRow, ManagerSettings, TeamItem, TeamMember, TeamModule, TeamSummary, Workflow } from '../models/approvals';

/** approvals app (batches 28-29): workflow levels, final-approver inbox, maker-checker decisions. */
export const workflowList = () => post<Workflow[]>(EP.apWorkflows, {});
export const workflowSet = (module: ApprovalModule, f: { levels?: number; owner_override?: boolean }) =>
  post<Workflow[]>(EP.apWorkflows, { module, ...f });
export const approvalInbox = (module?: ApprovalModule) => post<InboxRow[]>(EP.apInbox, module ? { module } : {});
export const approvalDetail = (request_id: number) => post<InboxDetail>(EP.apDetail, { request_id });
/** PAYROLL_FINALIZE / PAYOUT only; reject needs a note */
export const approvalReview = (request_id: number, approve: boolean, note: string) =>
  post(EP.apReview, { request_id, approve, note });
/** the maker withdraws a payroll finalisation / payout request */
export const approvalCancel = (request_id: number, note = '') => post(EP.apCancel, { request_id, note });

// ---- batch 32: reporting managers ----
export const teamPending = (modules?: TeamModule[]) => post<TeamItem[]>(EP.apTeamPending, modules?.length ? { modules } : {});
export const teamSummary = () => post<TeamSummary>(EP.apTeamSummary, {});
export const managerSettings = (f: Partial<ManagerSettings> = {}) => post<ManagerSettings>(EP.apManagerSettings, f);
export const myTeam = () => post<TeamMember[]>(EP.myTeam, {});
/** POST the row's approve_request / reject_request to its own review endpoint; the note fills the empty note key. */
export function teamDecide(item: TeamItem, approve: boolean, note: string) {
  const body: Record<string, unknown> = { ...(approve ? item.approve_request : item.reject_request) };
  if (!approve) for (const k of ['review_remarks', 'review_note', 'note', 'comment']) if (k in body) body[k] = note;
  return post(item.review_endpoint, body);
}

// ---------------------------------------------------------------- batch 62: who approves what (read only)
export interface FlowStep { step: number; title: string; codes: string[]; roles: { id: number; name: string }[]; reporting_manager: boolean; reporting_manager_reach?: number | string | null; different_person?: boolean }
export interface Flow { module: string; label: string; levels: number; maker_checker: boolean; owner_override: boolean; scope_codes?: string[]; steps: FlowStep[]; no_role_warning?: string | null; updated_at?: string | null }
export interface FlowsAnswer { reporting_managers: { enabled: boolean; reach?: number | string | null }; flows: Flow[] }
export interface FlowPreview {
  levels: number; message?: string | null;
  steps: { step: number; title: string; people: { user_id: number; employee_id: number | null; employee_code: string | null; name: string; is_owner?: boolean }[] }[];
  employee?: { id: number; employee_code?: string; name?: string; reports_to?: { id: number; name: string } | null } | null;
}
export const approvalFlows = () => post<FlowsAnswer>(EP.approvalFlows, {});
export const approvalFlowPreview = (module: string, employee_id?: number) => post<FlowPreview>(EP.approvalFlowPreview, employee_id ? { module, employee_id } : { module });
