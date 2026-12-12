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
