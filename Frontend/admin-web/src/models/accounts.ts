export interface Ref { id: number | null; name: string }

/** accounts/my-profile/ : user fields + access fields in one object. */
export interface Profile {
  id: number;
  username: string;
  first_name: string;
  last_name: string;
  email: string | null;
  mobile: string | null;
  profile_photo: string | null;
  account_role: string | null;
  is_org_owner: boolean;
  organization: { id: number; name: string } | null;
  employee: {
    id: number;
    employee_code: string;
    full_name: string;
    branch: Ref | null;
    department: Ref | null;
    designation: Ref | null;
    reports_to: { id: number; full_name: string } | null;
  } | null;
  access_role: Ref | null;
  permissions: string[];
  /** batch 51: still signing in with the emailed temporary password */
  password_is_temporary?: boolean;
  /** batch 50 */
  organization_status?: OrgStatusBrief | null;
  /** batch 54: plan & module access */
  plan_access?: PlanAccess | null;
  /** batch 32: people report to this user and reporting-manager rights are on */
  reporting_manager?: ReportingManagerInfo;
}

export interface ReportingManagerInfo {
  enabled: boolean;
  reach: 'DIRECT' | 'ALL_LEVELS';
  is_reporting_manager: boolean;
  direct_reports: number;
  team_size: number;
  pending_approvals: number;
  rm_permissions: string[];
}

export interface Organization {
  id: number;
  organization_name: string;
  legal_name: string | null;
  organization_code: string | null;
  business_type: string | null;
  industry: string | null;
  description: string | null;
  registration_number: string | null;
  gst_number: string | null;
  pan_number: string | null;
  cin_number: string | null;
  email: string | null;
  phone_number: string | null;
  alternate_phone_number: string | null;
  website: string | null;
  address_line_1: string | null;
  address_line_2: string | null;
  city: string | null;
  district: string | null;
  state: string | null; // TEXT name
  pincode: string | null;
  country: string | null;
  latitude: string | null;
  longitude: string | null;
  logo: string | null;
  owner: number | null;
  is_active: boolean;
}

export interface Branch {
  id: number;
  name: string;
  code: string | null;
  address: string | null;
  city: string | null;
  state_id: number | null;
  state_name: string | null;
  latitude: string | null;
  longitude: string | null;
  allowed_radius_meters: number | null;
  is_active: boolean;
  employee_count: number;
}

export interface PermissionItem { code: string; group: string; label: string }

export interface AccessRole {
  id: number;
  name: string;
  description: string | null;
  is_active: boolean;
  permission_codes: string[];
  employee_count: number;
}

// ---------------------------------------------------------------- batch 50: company status
export type OrgStatusCode = 'ACTIVE' | 'SUSPENDED' | 'CLOSED';
export type OrgRequestType = 'DEACTIVATE' | 'CLOSE' | 'REACTIVATE';
export interface OrgStatusRequest {
  id: number; request_type: OrgRequestType; request_type_label: string; reason: string; document: string | null; effective_date: string | null;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED'; requested_by_name: string | null; review_note: string | null; reviewed_by_name: string | null;
  reviewed_at: string | null; applied_at: string | null; created_at: string;
}
export interface OrgStatusChange { id: number; from_status: OrgStatusCode; to_status: OrgStatusCode; reason: string | null; request_id: number | null; changed_by_name: string | null; created_at: string }
/** my-profile organization_status (also present while ACTIVE) */
export interface OrgStatusBrief { id: number; name: string; status: OrgStatusCode; reason: string | null; changed_at: string | null; is_owner: boolean; message: string | null; open_request: OrgStatusRequest | null }
/** organization/status/ (owner only) */
export interface OrgStatusInfo extends OrgStatusBrief {
  impact: { active_employees: number; people_with_login: number };
  requests: OrgStatusRequest[]; history: OrgStatusChange[]; can_request: OrgRequestType[];
}

// ---------------------------------------------------------------- batch 54-55: plans & billing access
export interface PlanPaymentDue {
  invoice_id: number;
  kind?: string;
  total: string | number;
  due_on?: string | null;
  overdue_days?: number;
}
export interface PlanAccess {
  has_plan: boolean;
  plan: { id?: number; code?: string; name?: string } | string | null;
  status: 'TRIAL' | 'ACTIVE' | 'PAST_DUE' | 'EXPIRED' | 'SUSPENDED' | 'CANCELLED' | string | null;
  read_only: boolean;
  modules: string[];
  trial_days_left?: number | null;
  trial_ends_on?: string | null;
  grace_ends_on?: string | null;
  payment_due?: PlanPaymentDue | null;
  cancel_at_period_end?: boolean;
  scheduled_plan?: { id?: number; code?: string; name?: string; takes_effect_on?: string | null } | string | null;
  legal_to_accept?: (string | { kind: string; version?: string; title?: string; url?: string })[] | null;
}
