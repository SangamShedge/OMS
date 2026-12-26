import type { Ref } from './accounts';

export interface EmployeeDocument {
  id: number;
  title: string;
  file: string | null;
  description: string | null;
  created_at: string;
  /** batch 45 */
  document_type?: string | null;
  expiry_date?: string | null;
  requires_acknowledgement?: boolean;
  acknowledged_at?: string | null;
}

export type EmploymentType = 'FULL_TIME' | 'PART_TIME' | 'CONTRACT' | 'INTERN' | 'CONSULTANT';
export const EMPLOYMENT_TYPES: { value: EmploymentType; label: string }[] = [
  { value: 'FULL_TIME', label: 'Full time' }, { value: 'PART_TIME', label: 'Part time' }, { value: 'CONTRACT', label: 'Contract' },
  { value: 'INTERN', label: 'Intern' }, { value: 'CONSULTANT', label: 'Consultant' },
];
export const employmentLabel = (v: string | null | undefined) => EMPLOYMENT_TYPES.find((x) => x.value === v)?.label ?? v ?? '—';
/** types that normally have an end date */
export const FIXED_TERM: string[] = ['CONTRACT', 'INTERN', 'CONSULTANT'];

/** batch 51: who can sign in, and whether the welcome email's temporary password is still in use */
export interface LoginStatus { has_login: boolean; username?: string; email_sent_at?: string | null; password_is_temporary?: boolean; last_login?: string | null }

export interface Employee {
  /** batch 51: number from the company's previous system (optional, unique) */
  old_staff_number?: string | null;
  /** batch 51: detail only */
  login_status?: LoginStatus;
  /** batch 46 */
  employment_type?: EmploymentType;
  employment_end_date?: string | null;
  id: number;
  /** batch 31: latest exit that was not rejected / withdrawn */
  exit?: import('./exits').EmployeeExitSummary | null;
  /** batch 29: probation */
  confirmation_status?: 'NOT_APPLICABLE' | 'ON_PROBATION' | 'CONFIRMED';
  probation_end_date?: string | null;
  confirmed_on?: string | null;
  employee_code: string;
  full_name: string;
  first_name: string;
  middle_name: string | null;
  last_name: string;
  date_of_birth: string | null;
  gender: string | null;
  mobile: string | null;
  alternate_mobile: string | null;
  personal_email: string | null;
  /** batch 62: login email choice */
  work_email?: string | null;
  /** batch 63: number in the attendance device */
  biometric_id?: string | null;
  login_email_source?: 'PERSONAL' | 'WORK' | null;
  address: string | null;
  state: string | null; // TEXT names
  district: string | null;
  taluka: string | null;
  pincode: string | null;
  designation: string | null;
  department: string | null;
  joining_date: string | null;
  employment_status: string;
  resignation_date: string | null;
  emergency_contact_name: string | null;
  emergency_contact_number: string | null;
  emergency_contact_relation: string | null;
  profile_photo: string | null;
  pf_uan: string | null;
  /** voluntary PF % (0-88); used only when the organization's payroll PF type is Voluntary PF */
  vpf_percentage?: string | null;
  esi_ip_number: string | null;
  pan_number: string | null;
  work_state: number | null; // state id
  work_state_name: string | null;
  attendance_location_exempt: boolean;
  tax_regime: string | null;
  bank_account_number: string | null;
  bank_ifsc: string | null;
  bank_name: string | null;
  bank_branch: string | null;
  upi_id: string | null;
  documents?: EmployeeDocument[];
  organization_name?: string | null; // only in employees/my-profile/
  is_active: boolean;
  has_user_account: boolean;
  created_at?: string;
  branch: Ref | null;
  department_ref: Ref | null;
  designation_ref: Ref | null;
  access_role: Ref | null;
  reports_to: { id: number; employee_code: string; full_name: string } | null;
}

export interface Department {
  id: number; name: string; code: string | null; is_active: boolean; employee_count: number;
}
export interface Designation {
  id: number; name: string; is_active: boolean; employee_count: number;
}

export interface Pager { page: number; page_size: number; total: number; total_pages: number }
export interface EmployeePage { items: Employee[]; scopeApplied: string; pagination?: Pager }

export interface EmployeeListFilters {
  search?: string;
  scope?: string;
  branch_id?: number;
  department_id?: number;
  designation_id?: number;
  access_role_id?: number;
  reports_to_id?: number;
  /** true = list people who left (to reactivate them) */
  inactive_only?: boolean;
  /** batch 46 */
  employment_type?: string;
  /** batch 29: server paging, only when page is sent (pickers still load everyone) */
  page?: number;
  page_size?: number;
}

// ---------------------------------------------------------------- batch 29: probation
export type ConfirmationStatus = 'NOT_APPLICABLE' | 'ON_PROBATION' | 'CONFIRMED';
export interface ProbationRow {
  employee_id: number; employee_code: string; name: string; department: string | null; reports_to_id: number | null;
  joining_date: string | null; confirmation_status: ConfirmationStatus; probation_end_date: string | null;
  days_left: number | null; overdue: boolean; confirmed_on: string | null;
  history: { action: string; old_end_date: string | null; new_end_date: string | null; note: string; by_name: string | null; at: string }[];
}

// ---------------------------------------------------------------- batch 45 / 46
export interface DocType { code: string; label: string }
export interface ExpiringDoc extends EmployeeDocument { employee: { id: number; employee_code: string; name: string }; days_left: number }
export interface ChangeRequest {
  id: number; employee: { id: number; employee_code: string; name: string };
  changes: { field: string; label: string; old: string | null; new: string | null }[];
  reason: string; proof: string | null; status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED' | string;
  reviewed_by_name: string | null; reviewed_at: string | null; review_note: string | null; applied_at: string | null;
  approval?: import('./approvals').ApprovalBlock | null; created_at: string;
}
export type EventType = 'JOINED' | 'PROMOTION' | 'TRANSFER' | 'ROLE_CHANGE' | 'MANAGER_CHANGE' | 'TYPE_CHANGE' | 'CONVERSION' | 'OTHER';
export interface JobEvent {
  id: number | null; event_type: EventType; event_label: string; effective_date: string;
  changes: { field: string; label: string; old: string | null; new: string | null }[];
  note: string; letter: string | null; created_by_name: string | null; created_at: string | null;
}
export interface EndingSoon { id: number; employee_code: string; name: string; employment_type: EmploymentType; employment_end_date: string; days_left: number }
