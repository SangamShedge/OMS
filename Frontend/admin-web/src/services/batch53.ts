import { EP } from '../config/api';
import { post, postBlob } from '../core/http';

export interface BulkTransferRow {
  employee_id: number;
  employee_code?: string;
  name?: string;
  status: 'READY' | 'CHANGED' | 'NO_CHANGE' | 'ERROR';
  changes?: Record<string, unknown>;
  errors?: string[] | Record<string, string>;
}

export interface BulkTransferResult {
  applied: boolean;
  rows: BulkTransferRow[];
  summary?: Record<string, number>;
}

export interface HandoverResult {
  applied: boolean;
  rows: { employee_id: number; employee_code?: string; name?: string; status?: string }[];
  pending_requests?: Record<string, number>;
}

export const empBulkTransfer = (body: {
  employee_ids: number[];
  designation_id?: number;
  department_id?: number;
  branch_id?: number;
  reports_to_id?: number | null;
  access_role_id?: number;
  event_type?: string;
  effective_date?: string;
  note?: string;
  apply?: boolean;
}) => post<BulkTransferResult>(EP.empBulkTransfer, body);

export const empManagerHandover = (body: {
  from_employee_id: number;
  to_employee_id: number;
  employee_ids?: number[];
  note?: string;
  apply?: boolean;
}) => post<HandoverResult>(EP.empManagerHandover, body);

export const empBulkCreateLogins = (body: { employee_ids?: number[]; all_without_login?: boolean; apply?: boolean }) =>
  post<{ applied?: boolean; count?: number; created?: number; rows?: unknown[] }>(EP.empBulkCreateLogins, body);

export const empBulkResendLogin = (body: { employee_ids?: number[]; not_signed_in?: boolean }) =>
  post<{ count?: number; sent?: number; rows?: unknown[] }>(EP.empBulkResendLogin, body);

export const empExport = (body: { status?: 'ACTIVE' | 'INACTIVE' | 'ALL'; department_id?: number; branch_id?: number; designation_id?: number }) =>
  postBlob(EP.empExport, body, 'employees.xlsx');

export const teamBulkCreate = (body: {
  project: number;
  employee_ids: number[];
  project_role?: string;
  allocation_percentage?: number;
  start_date?: string;
  end_date?: string;
  notes?: string;
}) => post(EP.teamBulkCreate, body);

export const assetBulkAssign = (body: { items: { asset_id: number; employee_id: number; condition?: string; note?: string }[]; assigned_on?: string }) =>
  post(EP.assetBulkAssign, body);

export const assetBulkReturn = (body: { asset_ids?: number[]; employee_id?: number; returned_on?: string; condition?: string; note?: string; status_after?: string }) =>
  post(EP.assetBulkReturn, body);

export const engSurveyAdminDetail = (survey_id: number) =>
  post<Record<string, unknown>>(EP.engSurveyAdminDetail, { survey_id });

export const orgAssignUser = (body: { organization_id: number; email?: string; mobile?: string; role_id?: number }) =>
  post(EP.orgAssignUser, body);
