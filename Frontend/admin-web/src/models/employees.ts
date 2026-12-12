import type { Ref } from './accounts';

export interface EmployeeDocument {
  id: number;
  title: string;
  file: string | null;
  description: string | null;
  created_at: string;
}

export interface Employee {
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

export interface EmployeePage { items: Employee[]; scopeApplied: string; pagination?: { page: number; page_size: number; total: number; total_pages: number } }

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
