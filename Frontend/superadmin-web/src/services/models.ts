/** Shapes returned by the super admin APIs. */

export interface Role { id: number; name: string; is_active: boolean; created_at?: string; updated_at?: string }

export interface User {
  id: number;
  username: string;
  first_name: string;
  last_name: string;
  email: string;
  mobile: string;
  profile_photo: string | null;
  role: number | null;
  role_details: Role | null;
  is_active: boolean;
  date_joined?: string;
  created_at?: string;
  updated_at?: string;
}

export interface Profile extends User {
  account_role?: string | null;
  is_org_owner?: boolean;
  organization?: { id: number; name: string } | null;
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
  state: string | null;
  pincode: string | null;
  country: string | null;
  latitude: string | null;
  longitude: string | null;
  logo: string | null;
  owner: number | null;
  created_by: number | null;
  updated_by: number | null;
  is_active: boolean;
  /** batch 50 */
  status?: OrgStatus;
  status_reason?: string | null;
  status_changed_at?: string | null;
  /** batch 51: 2-4 letters (not every backend version returns it) */
  code_prefix?: string | null;
  created_at: string;
  updated_at: string;
}

export interface Backup { id: number; file_name: string; storage_key: string | null; file_size: number; file_size_mb: number; created_by: number | null; created_at: string }

export interface State { id: number; state_code: string; state_name: string; is_active?: boolean }
export interface District { id: number; state_id: number; district_name: string; is_active?: boolean }
export interface Taluka { id: number; state_id: number; district_id: number; taluka_name: string; is_active?: boolean }

export interface PincodeLookup {
  found: boolean;
  pincode: string;
  state?: string;
  state_id?: number | null;
  district?: string;
  district_id?: number | null;
  districts?: string[];
  talukas?: string[];
  cities?: string[];
  localities?: string[];
  post_offices?: { name: string; locality: string; office_type: string; office_type_label: string; is_delivery: boolean; taluka: string; head_office: string; district: string }[];
  latitude?: number | null;
  longitude?: number | null;
}
export interface PincodeRow { pincode: string; locality: string; taluka: string; district: string; state: string; taluka_id: number | null; district_id: number | null; state_id: number | null }
export interface PincodeStatus {
  loaded: boolean; offices: number; pincodes: number; pincodes_with_taluka: number; offices_with_location: number;
  imported_at: string | null; by_state: { state: string; state_id: number | null; pincodes: number }[];
}

export interface RateConfig {
  id: number;
  organization: number | null;
  component_code: string;
  rate_percentage: string;
  wage_ceiling: string | null;
  calculation_base: string;
  effective_from: string;
  effective_to: string | null;
  notification_reference: string | null;
  notes: string | null;
  updated_at?: string;
}
export interface Slab {
  id: number;
  slab_type: string;
  state: number | null;
  state_name: string | null;
  income_from: string;
  income_to: string | null;
  fixed_amount: string | null;
  rate_percentage: string | null;
  is_february_override: boolean;
  additional_amount: string;
  frequency: string;
  effective_from: string;
  effective_to: string | null;
  notes: string | null;
  /** batch 52: "" everyone, MALE, FEMALE */
  gender?: string;
}

export interface TaxRule {
  id?: number;
  tax_year: number;
  tax_year_label?: string;
  regime: 'OLD' | 'NEW';
  standard_deduction: string;
  rebate_income_limit: string;
  rebate_max: string;
  rebate_marginal_relief: boolean;
  cess_percentage: string;
  surcharge_slabs: { above: number | string; rate: number | string }[];
  senior_exemption_limit: string | null;
  super_senior_exemption_limit: string | null;
  deduction_limits: Record<string, number | string>;
  allow_chapter_deductions: boolean;
  allow_hra_exemption: boolean;
  allow_home_loan_interest: boolean;
  allow_professional_tax: boolean;
  notes: string;
  updated_at?: string;
}

export interface Attachment { id: number; file_name: string; file_size: number; content_type: string; url: string | null; created_at: string }
export interface TicketRow {
  id: number;
  number: string;
  subject: string;
  category: string;
  category_label: string;
  priority: string;
  status: string;
  status_label: string;
  module: string;
  source: string;
  raised_by: { id: number; name: string } | null;
  assigned_to: number | null;
  assigned_to_name: string | null;
  first_response_due: string | null;
  resolution_due: string | null;
  first_responded_at: string | null;
  resolved_at: string | null;
  closed_at: string | null;
  closed_reason: string;
  is_overdue: boolean;
  overdue_type: string | null;
  rating: number | null;
  created_at: string;
  last_activity_at: string;
  organization: { id: number; name: string; owner_name?: string | null; owner_email?: string | null; owner_mobile?: string | null };
}
export interface TicketMessage { id: number; author_name: string | null; from_support: boolean; is_internal: boolean; body: string; created_at: string; attachments: Attachment[] }
export interface TicketDetail extends TicketRow {
  description: string;
  page_url: string;
  app_version: string;
  rating_feedback: string;
  attachments: Attachment[];
  messages: TicketMessage[];
  can_reply: boolean;
  can_reopen: boolean;
  can_rate: boolean;
  /** batch 59: storage clean-up requests */
  request_details?: Record<string, unknown> | null;
  cleanup_preview?: {
    total_files?: number;
    estimated_bytes?: number;
    items?: { type: string; label?: string; files: number; estimated_bytes: number }[];
    run_with?: Record<string, unknown>;
  } | null;
}
export interface SupportSummary {
  by_status: Record<string, number>;
  open: number;
  overdue: number;
  unassigned_open: number;
  by_priority: Record<string, number>;
  by_category: Record<string, number>;
  avg_first_response_hours: number | null;
  avg_resolution_hours: number | null;
  rating: { average: number | null; count: number };
}
export interface SupportSettings {
  first_response_hours: Record<string, number>;
  resolution_hours: Record<string, number>;
  auto_close_days: number;
  updated_at: string | null;
  agents: { id: number; name: string }[];
  /** batch 59 & 60: platform email alerts */
  alert_emails?: string[];
  alert_email_events?: string[];
  daily_digest?: boolean;
  alert_events?: { code: string; label: string; email?: boolean }[];
}

export interface AuditRow {
  id: number;
  created_at: string;
  action: string;
  action_label: string;
  module: string | null;
  object_type: string | null;
  object_id: string | null;
  description: string | null;
  user: { id: number; username: string; name: string; employee_id: number | null; employee_code: string | null } | null;
  ip_address: string | null;
  device: string | null;
  has_changes: boolean;
  organization: { id: number; name: string } | null;
}

// ---------------------------------------------------------------- batch 43: post offices
export interface Office {
  id: number; pincode: string; office_name: string; locality: string; office_type: string; office_type_label: string;
  is_delivery: boolean; taluka_id: number | null; taluka_name: string; district_id: number | null; district_name: string;
  state_id: number | null; state_name: string; head_office: string; division: string; region: string; circle: string;
  latitude: number | null; longitude: number | null; created_at?: string;
}
export interface ImportResult {
  applied: boolean; rows: number;
  counts: Record<string, { created: number; updated: number; unchanged: number; errors: number }>;
  changes: { sheet: string; row: number; action: string; id: number | null; name: string; fields?: string[] }[];
  errors: { sheet: string; row: number; field: string; message: string }[];
  changes_total: number; errors_total: number;
}

// ---------------------------------------------------------------- batch 48: storage
export interface StScan {
  id: number; status: string; total_bytes: number; total_size: string; total_files: number; orphan_files: number; orphan_bytes: number;
  orphan_size: string; started_at: string; finished_at: string | null; requested_by_name: string | null; error: string | null;
  by_category: { category: string; label: string; deletable: boolean; bytes: number; size: string; files: number }[];
  by_organization: { organization_id: number | null; name: string; bytes: number; size: string; files: number; unlinked?: boolean }[];
}
export interface StUsage {
  latest: StScan | null; running: Partial<StScan> | null;
  history: { id: number; finished_at: string; total_bytes: number; total_size: string; total_files: number }[];
}
export interface StPolicy {
  category: string; label: string; rule: string; enabled: boolean; unit: 'days' | 'backups'; retention_days: number | null; keep_last: number | null;
  default_enabled: boolean; default_value: number; last_run_at: string | null; last_run_files: number; updated_at: string;
}
export interface StPreview {
  category: string; label: string; rule: string; older_than_days: number | null; keep_last: number | null; organization_id: number | null;
  files: number; estimated_bytes: number | null; estimated_size: string | null; by_organization: { organization_id: number | null; name: string; files: number }[]; sample: string[];
}
export interface StLog {
  id: number; run_type: string; run_type_label: string; category: string | null; category_label: string | null; organization: { id: number; name: string } | null;
  older_than_days: number | null; keep_last: number | null; status: string; files_deleted: number; bytes_freed: number; size_freed: string;
  bytes_estimated: boolean; files_failed: number; error: string | null; started_by_name: string | null; started_at: string; finished_at: string | null;
}
export interface StOrphans {
  scanned_at: string | null; files: number; bytes: number; size: string; by_folder: { folder: string; files: number; bytes: number; size: string }[];
  sample: string[]; min_age_days: number; note: string; running: StLog | null;
}

// ---------------------------------------------------------------- batch 50-52: company status, letters, setup
export type OrgStatus = 'ACTIVE' | 'SUSPENDED' | 'CLOSED';
export interface StatusRequest {
  id: number; request_type: 'DEACTIVATE' | 'CLOSE' | 'REACTIVATE'; request_type_label: string; reason: string; document: string | null;
  effective_date: string | null; status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED'; requested_by_name: string | null; review_note: string | null;
  reviewed_by_name: string | null; reviewed_at: string | null; applied_at: string | null; created_at: string;
  organization?: { id: number; name: string; status: OrgStatus; owner_name: string | null; owner_email: string | null };
}
export interface StatusLog { id: number; from_status: string; to_status: string; reason: string | null; request_id: number | null; changed_by_name: string | null; created_at: string }
export interface StatusHistory {
  id: number; name: string; status: OrgStatus; reason: string | null; changed_at: string | null;
  impact: { active_employees: number; people_with_login: number }; history: StatusLog[]; requests: StatusRequest[];
}
export interface CodeCheck { letters: string | null; available: boolean; reason?: string; suggestion?: string }
export interface SetCodePreview {
  organization_id: number; old_letters: string | null; letters: string; old_company_code?: string; company_code?: string; organization_code?: string;
  employees_keeping_old_codes: number; next_employee_code?: string | null; warning: string | null;
}
export interface RenumberPreview { letters?: string; employees: { id: number; name: string; old_code: string; new_code: string }[]; count?: number }
export interface DefaultsResult { organization_id: number; settings: string[]; starter_data: string[] | null; applied: boolean }
export interface SetupItem { key: string; label: string; status: 'ok' | 'missing' | 'added' | 'warning' | 'info'; detail: string; added: string[] }
export interface SetupResult { applied: boolean; items: SetupItem[]; to_add?: number; added?: number; warnings?: string[] | number }

// ---------------------------------------------------------------- batch 53: login lookup
export interface UserLookupResult {
  user?: User;
  id?: number;
  username?: string;
  email?: string;
  mobile?: string;
  is_active?: boolean;
  companies?: { organization_id?: number; id?: number; name?: string; organization_name?: string; status?: string; is_owner?: boolean; role?: string }[];
  organizations?: { organization_id?: number; id?: number; name?: string; organization_name?: string; status?: string; is_owner?: boolean; role?: string }[];
  employees?: { id?: number; employee_code?: string; name?: string; organization_name?: string; employment_status?: string }[];
}

// ---------------------------------------------------------------- batch 54: plans & subscriptions
export interface PlanModule {
  code: string;
  label: string;
  url_prefixes?: string[];
}
export interface SubModulesResponse {
  core: string[];
  modules: PlanModule[];
}
export interface SubPlan {
  id: number;
  code: string;
  name: string;
  description?: string;
  is_active: boolean;
  is_public?: boolean;
  billing_cycle?: 'MONTHLY' | 'YEARLY' | string;
  base_price?: string | number | null;
  price_per_employee?: string | number | null;
  employee_limit?: number | null;
  storage_quota_mb?: number | null;
  modules: PlanModule[];
  companies?: number;
  sort_order?: number;
  updated_at?: string;
}
export interface SubSettings {
  default_plan?: SubPlan | null;
  new_company_trial?: boolean;
  trial_days?: number;
  grace_days?: number;
  trial_reminder_days?: number;
  updated_at?: string | null;
}
export interface SubCompanyRow {
  organization_id: number;
  organization_name: string;
  organization_code?: string;
  company_status?: string;
  plan?: { id?: number; code?: string; name?: string } | null;
  status?: string;
  read_only?: boolean;
  trial_ends_on?: string | null;
  trial_days_left?: number | null;
  current_period_end?: string | null;
  employees?: { active: number; limit: number | null };
  over_employee_limit?: boolean;
  storage_mb?: number;
  storage_quota_mb?: number | null;
  over_storage?: boolean;
  overrides?: number;
}
export interface SubOverride {
  id: number;
  kind: string;
  kind_label?: string;
  module?: string | null;
  module_label?: string | null;
  value?: string | number | boolean | null;
  ends_on?: string | null;
  reason?: string | null;
  is_active?: boolean;
  in_force?: boolean;
  created_at?: string;
  created_by?: string | null;
}
export interface SubHistoryItem {
  id?: number;
  event_type?: string;
  event_label?: string;
  message?: string;
  created_at?: string;
  by?: string | null;
}
export interface SubCompanyDetail {
  has_plan?: boolean;
  organization_id?: number;
  organization_name?: string;
  plan?: { id?: number; code?: string; name?: string } | null;
  status?: string | null;
  effective_status?: string | null;
  read_only?: boolean;
  trial_ends_on?: string | null;
  trial_days_left?: number | null;
  current_period_end?: string | null;
  grace_ends_on?: string | null;
  employees?: { active: number; limit: number | null; room?: number | null; level?: string };
  storage_quota_mb?: number | null;
  modules?: { code: string; label: string; source: string; enabled: boolean }[];
  overrides?: SubOverride[];
  all_overrides?: SubOverride[];
  history?: SubHistoryItem[];
  storage?: SubCompanyStorage;
}
export interface SubCompanyStorage {
  used_mb?: number;
  used_bytes?: number;
  quota_mb?: number | null;
  level?: 'OK' | 'WARNING' | 'FULL' | string;
  by_category?: { category: string; label?: string; bytes: number; size?: string; files: number }[];
}
export interface SubDashboard {
  by_status?: Record<string, number>;
  by_plan?: { plan_id?: number | null; plan_name?: string; name?: string; count: number }[] | Record<string, number>;
  trials_ending?: SubCompanyRow[] | number;
  over_limits?: SubCompanyRow[] | number;
}