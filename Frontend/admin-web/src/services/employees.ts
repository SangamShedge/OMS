import { EP } from '../config/api';
import { post, postForm } from '../core/http';
import { clean } from '../core/helpers';
import type { UploadPart } from '../core/http';
import type { ApiResult } from '../models/common';
import type {
  Department, Designation, Employee, EmployeeDocument, EmployeeListFilters, EmployeePage,
} from '../models/employees';

/** employees app: people, documents, departments, designations. */

export async function employeeList(f: EmployeeListFilters = {}): Promise<ApiResult<EmployeePage>> {
  const body: Record<string, unknown> = {};
  Object.entries(f).forEach(([k, v]) => { if (v !== undefined && v !== '' && v !== null) body[k] = v; });
  const r = await post<Employee[]>(EP.employeeList, body);
  return {
    ...r,
    data: r.ok ? { items: r.data ?? [], scopeApplied: String(r.raw.scope_applied ?? 'all'), pagination: r.raw.pagination as EmployeePage['pagination'] } : null,
  };
}

/** The logged-in user's OWN employee record. Only for accounts that have one (an owner/admin without an employee gets an error). */
export const myEmployeeProfile = () => post<Employee>(EP.employeeMyProfile, {});

export const employeeDetail = (employee_id: number) => post<Employee>(EP.employeeDetail, { employee_id });

export interface EmployeeFiles { photo?: File | null; documents?: File[] }

function parts({ photo, documents = [] }: EmployeeFiles): UploadPart[] {
  return [
    ...(photo ? [{ field: 'profile_photo', file: photo }] : []),
    ...documents.map((file) => ({ field: 'documents', file })),
  ];
}

/** Always multipart (photo + documents). */
export const employeeCreate = (fields: Record<string, unknown>, files: EmployeeFiles = {}) =>
  postForm<Employee>(EP.employeeCreate, fields, parts(files));

export const employeeUpdate = (employee_id: number, fields: Record<string, unknown>, files: EmployeeFiles = {}) =>
  postForm<Employee>(EP.employeeUpdate, { employee_id, ...fields }, parts(files));

export const employeeCreateUser = (employee_id: number) => post(EP.employeeCreateUser, { employee_id });

export interface ExitResult {
  last_working_day?: string;
  closed_shift_assignments?: number;
  closed_salary_assignments?: number;
  future_shift_assignments?: number;
  future_salary_assignments?: number;
  /** the login was switched off (not for owners / people who also belong to another organization) */
  login_disabled?: boolean;
  /** company assets still with the person (information only; the exit is not blocked) */
  assets_held?: { id: number; asset_code: string; name: string }[];
}
export const employeeDeactivate = (employee_id: number, last_working_day?: string) =>
  post<ExitResult>(EP.employeeDeactivate, { employee_id, ...(last_working_day ? { last_working_day } : {}) });

export const employeeDocUpload = (employee_id: number, file: File, title?: string, description?: string) =>
  postForm<EmployeeDocument>(EP.employeeDocUpload, { employee_id, title, description }, [{ field: 'file', file }]);
export const employeeDocDelete = (document_id: number) => post(EP.employeeDocDelete, { document_id });

// ---------------------------------------------------------------- departments
export const departmentList = (opts: { search?: string; is_active?: boolean } = {}) =>
  post<Department[]>(EP.departmentList, { ...opts });
export const departmentCreate = (name: string, code?: string) =>
  post(EP.departmentCreate, { name, ...(code ? { code } : {}) });
export const departmentUpdate = (department_id: number, name: string, code: string) =>
  post(EP.departmentUpdate, { department_id, name, code });
export const departmentDeactivate = (department_id: number) => post(EP.departmentDeactivate, { department_id });

// ---------------------------------------------------------------- designations
export const designationList = (opts: { search?: string; is_active?: boolean } = {}) =>
  post<Designation[]>(EP.designationList, { ...opts });
export const designationCreate = (name: string) => post(EP.designationCreate, { name });
export const designationUpdate = (designation_id: number, name: string) =>
  post(EP.designationUpdate, { designation_id, name });
export const designationDeactivate = (designation_id: number) => post(EP.designationDeactivate, { designation_id });

export interface ReactivateResult { employee_id: number; employee_code: string; joining_date: string | null; login_enabled: boolean; has_login: boolean; next_steps: string[] }
/** Rehire: same record, history and login. Shift and salary are NOT restored; the result lists what to assign again. */
export const employeeReactivate = (employee_id: number, joining_date?: string) =>
  post<ReactivateResult>(EP.employeeReactivate, { employee_id, ...(joining_date ? { joining_date } : {}) });

// ---------------------------------------------------------------- batch 29: probation
import type { ProbationRow } from '../models/employees';
export const probationList = (f: { scope?: string; confirmation_status?: string; due_within_days?: number }, page: number, page_size = 50) =>
  post<ProbationRow[]>(EP.probationList, clean({ ...f, page, page_size }));
export const probationConfirm = (employee_id: number, confirmed_on: string, note: string) =>
  post<ProbationRow>(EP.probationConfirm, { employee_id, confirmed_on, note });
export const probationExtend = (employee_id: number, new_end_date: string, note: string) =>
  post<ProbationRow>(EP.probationExtend, { employee_id, new_end_date, note });
