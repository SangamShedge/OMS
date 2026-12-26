import { EP } from '../config/api';
import { post } from '../core/http';

/** batch 62: org chart (employees app). Read only; managers change through bulk-transfer. */
export type Today = 'PRESENT' | 'ABSENT' | 'HALF_DAY' | 'ON_LEAVE' | 'NOT_IN' | string | null;
export interface OrgNode {
  id: number; employee_code: string; name: string; designation: string | null; department: string | null; branch: string | null;
  profile_photo: string | null; today: Today; reports_to_id: number | null; manager_inactive?: boolean;
  direct_count: number; team_count: number; pending_requests?: number; children?: OrgNode[]; has_more?: boolean;
  /** batch 63d: false = shown only to keep the tree joined (outside the filter) */
  in_filter?: boolean;
}
export type OrgScope = 'all' | 'COMPANY' | 'BRANCH' | 'DEPARTMENT' | 'LINE_AND_PEERS' | 'MY_LINE' | 'team' | 'self';
export interface OrgChart { scope: OrgScope; me: number | null; roots: OrgNode[]; unassigned: OrgNode[]; loops: OrgNode[][]; total: number;
  /** batch 63d */ view?: string; filtered?: boolean; matched?: number }
export interface OrgFilter { branch_id?: string; department_id?: string; search?: string }
const cleanF = (f: OrgFilter = {}) => Object.fromEntries(Object.entries(f).filter(([, v]) => v && String(v).trim()).map(([k, v]) => [k, k.endsWith('_id') ? Number(v) : String(v).trim()]));
export interface OrgCard extends OrgNode {
  work_email?: string | null; joining_date?: string | null; employment_type?: string | null;
  manager?: { id: number; employee_code: string; name: string } | null;
  reporting_chain?: { id: number; name: string }[];
  is_me?: boolean; can_open_profile?: boolean;
  mobile?: string | null; personal_email?: string | null; login_email?: string | null;
  pending_total?: number; pending_requests?: number;
}
export const orgChart = (depth = 2, f: OrgFilter = {}) => post<OrgChart>(EP.orgChart, { depth, ...cleanF(f) });
export const orgChartChildren = (employee_id: number, depth = 1, f: OrgFilter = {}) => post<{ employee_id: number; children: OrgNode[] }>(EP.orgChartChildren, { employee_id, depth, ...cleanF(f) });
export const orgChartCard = (employee_id: number) => post<OrgCard & { pending_requests?: number | Record<string, number> }>(EP.orgChartCard, { employee_id });
export const reportingChain = (employee_id?: number) => post<{ chain: (OrgNode & { level: number })[]; manager_inactive?: boolean }>(EP.reportingChain, employee_id ? { employee_id } : {});
