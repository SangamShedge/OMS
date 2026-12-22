import { EP } from '../config/api';
import { post, postForm } from '../core/http';
import type { UploadPart } from '../core/http';
import type { AccessRole, Branch, Organization, PermissionItem, Profile } from '../models/accounts';

/** accounts app: login, OTP, password, profile, organization, branches, access roles. */

// ---------------------------------------------------------------- auth
export interface TwoFactorChallenge {
  two_factor_required: true;
  challenge_token: string;
  channel?: string;
  sent_to?: string;
  expires_in_minutes?: number;
  trust_device_days?: number;
}
export interface LoginSuccess { access: string; refresh: string; trusted_device_token?: string }

export const login = (username: string, password: string, trusted_device_token?: string | null) =>
  post<LoginSuccess | TwoFactorChallenge>(EP.login, { username, password, ...(trusted_device_token ? { trusted_device_token } : {}) });

export const verify2fa = (challenge_token: string, code: string, trust_device: boolean) =>
  post<LoginSuccess>(EP.loginVerify2fa, { challenge_token, code, trust_device });

export const resend2fa = (challenge_token: string) =>
  post(EP.loginResend2fa, { challenge_token });

/** purpose: EMAIL_VERIFICATION | FORGOT_PASSWORD | LOGIN | CHANGE_EMAIL */
export const sendOtp = (email: string, purpose: string) =>
  post<{ expires_at: string }>(EP.sendOtp, { email, purpose });

export const verifyOtp = (email: string, otp: string, purpose: string) =>
  post<{ remaining_attempts?: number } | null>(EP.verifyOtp, { email, otp, purpose });

export const forgotPassword = (email: string, new_password: string, confirm_password: string) =>
  post(EP.forgotPassword, { email, new_password, confirm_password });

export const changePassword = (old_password: string, new_password: string, confirm_password: string) =>
  post(EP.changePassword, { old_password, new_password, confirm_password });

// ---------------------------------------------------------------- profile
export const myProfile = (organizationId?: number) => post<Profile>(EP.myProfile, {}, {}, organizationId);

/** Name + photo editable. email / mobile only when given (employees: read only). */
export function updateMyProfile(
  fields: { first_name?: string; last_name?: string; email?: string; mobile?: string },
  photo?: File | null,
) {
  const files: UploadPart[] = photo ? [{ field: 'profile_photo', file: photo }] : [];
  return postForm(EP.myProfileUpdate, fields, files);
}

// ---------------------------------------------------------------- organization
export const myOrganizations = () => post<Organization[]>(EP.myOrganizations, {});

/** Owner only. Send only changed fields. `state` / `district` are TEXT names. */
export function organizationUpdate(id: number, fields: Record<string, unknown>, logo?: File | null) {
  const files: UploadPart[] = logo ? [{ field: 'logo', file: logo }] : [];
  return postForm<Organization>(EP.organizationUpdate, { id, ...fields }, files);
}

// ---------------------------------------------------------------- branches
export const branchList = (opts: { search?: string; is_active?: boolean } = {}) =>
  post<Branch[]>(EP.branchList, { ...opts });
export const branchCreate = (body: Record<string, unknown>) => post(EP.branchCreate, body);
export const branchUpdate = (branch_id: number, body: Record<string, unknown>) =>
  post(EP.branchUpdate, { branch_id, ...body });
export const branchDeactivate = (branch_id: number) => post(EP.branchDeactivate, { branch_id });

// ---------------------------------------------------------------- permissions + access roles
export const permissionList = () => post<PermissionItem[]>(EP.permissionList, {});
export const accessRoleList = (opts: { is_active?: boolean } = {}) => post<AccessRole[]>(EP.accessRoleList, { ...opts });
export const accessRoleCreate = (name: string, description: string, permission_codes: string[]) =>
  post(EP.accessRoleCreate, { name, description, permission_codes });
/** permission_codes is a FULL replacement. */
export const accessRoleUpdate = (access_role_id: number, name: string, description: string, permission_codes: string[]) =>
  post(EP.accessRoleUpdate, { access_role_id, name, description, permission_codes });
export const accessRoleDeactivate = (access_role_id: number) => post(EP.accessRoleDeactivate, { access_role_id });

export const logoutAllSessions = () => post<{ sessions_ended: number; devices_signed_out: number }>(EP.logoutAll, {});

/** Organizations I own or belong to, with full details (accounts/organization/list). */
export const organizationList = () => post<(Organization & { owner?: number | null; is_active?: boolean })[]>(EP.orgList, {});
export const organizationDetailById = (id: number) => post<Organization>(EP.orgDetail, { id });
/** Owner only. Everyone loses access to that organization. */
// batch 50: the owner cannot switch the company off; he sends a request the platform team reviews.
export const orgStatus = (organization_id?: number) => post<import('../models/accounts').OrgStatusInfo>(EP.orgStatus, organization_id ? { organization_id } : {});
export function orgStatusRequest(f: { organization_id?: number; request_type: string; reason: string; effective_date?: string }, document?: File | null) {
  const body = Object.fromEntries(Object.entries(f).filter(([, v]) => v !== undefined && v !== ''));
  return document ? postForm<import('../models/accounts').OrgStatusRequest>(EP.orgStatusRequest, body, [{ field: 'document', file: document }]) : post<import('../models/accounts').OrgStatusRequest>(EP.orgStatusRequest, body);
}
export const orgStatusRequestCancel = (request_id: number) => post(EP.orgStatusRequestCancel, { request_id });
