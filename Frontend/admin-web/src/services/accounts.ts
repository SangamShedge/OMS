import { EP } from '../config/api';
import { post, postForm } from '../core/http';
import type { UploadPart } from '../core/http';
import type { AccessRole, Branch, Organization, PermissionItem, Profile } from '../models/accounts';

/** accounts app: login, OTP, password, profile, organization, branches, access roles. */

// ---------------------------------------------------------------- auth
export type TwoFactorMethod = 'EMAIL' | 'APP' | 'RECOVERY';
export interface TwoFactorChallenge {
  two_factor_required: true;
  challenge_token: string;
  /** batch 61: EMAIL = code sent by email, APP = code from the authenticator app */
  channel?: 'EMAIL' | 'APP' | string;
  /** batch 61: ways this sign-in can be finished, first = channel; may hold EMAIL and RECOVERY */
  methods?: TwoFactorMethod[];
  /** EMAIL only, masked */
  sent_to?: string;
  /** batch 61: false = the code email could not be sent (offer Resend) */
  email_sent?: boolean;
  expires_in_minutes?: number;
  trust_device_days?: number;
}
export interface LoginSuccess { access: string; refresh: string; trusted_device_token?: string }

export const login = (username: string, password: string, trusted_device_token?: string | null) =>
  post<LoginSuccess | TwoFactorChallenge>(EP.login, { username, password, ...(trusted_device_token ? { trusted_device_token } : {}) });

/** batch 61: "Continue with Google". id_token = the Google button's credential. Same answers as login/. */
export const loginGoogle = (id_token: string, trusted_device_token?: string | null) =>
  post<LoginSuccess | TwoFactorChallenge>(EP.loginGoogle, { id_token, ...(trusted_device_token ? { trusted_device_token } : {}) });

/** method RECOVERY = a recovery code instead of the app / email code (batch 61). */
export const verify2fa = (challenge_token: string, code: string, trust_device: boolean, method?: 'RECOVERY') =>
  post<LoginSuccess>(EP.loginVerify2fa, { challenge_token, code, trust_device, ...(method ? { method } : {}) });

/** method EMAIL on an authenticator-app sign-in = send a code by email instead (batch 61). 502 + email_sent false when the email fails. */
export const resend2fa = (challenge_token: string, method?: 'EMAIL') =>
  post<{ channel: string; sent_to: string; email_sent: boolean }>(EP.loginResend2fa, { challenge_token, ...(method ? { method } : {}) });

// ---------------------------------------------------------------- my sign-in security (batch 57 / 61)
export interface TrustedDevice { id: number; user_agent: string | null; ip: string | null; created_at: string; last_used_at: string | null; expires_at: string }
export interface MySecurity {
  two_factor_rule: 'OFF' | 'OPTIONAL' | 'REQUIRED';
  two_factor_on: boolean;
  can_choose: boolean;
  my_choice: boolean;
  tier: 'ADMIN' | 'EMPLOYEE' | 'SUPER_ADMIN';
  method: 'EMAIL' | 'APP';
  app_allowed: boolean;
  email_allowed: boolean;
  app_configured: boolean;
  app_since: string | null;
  recovery_codes_left: number;
  google_available: boolean;
  google_linked: boolean;
  has_password: boolean;
  trust_device_days: number;
  password_change_required: boolean;
  password_changed_at: string | null;
  trusted_devices: TrustedDevice[];
}
export interface AppSetup { otpauth_uri: string; secret: string; issuer?: string; account?: string; expires_in_minutes?: number }

export const mySecurity = () => post<MySecurity>(EP.secMy, {});
export const myTwoFactor = (enable: boolean, password: string) => post<{ my_choice: boolean }>(EP.secMyTwoFactor, { enable, password });
export const revokeDevice = (device_id: number | 'all') => post<{ revoked: number }>(EP.secMyDeviceRevoke, device_id === 'all' ? { all: true } : { device_id });
export const appSetup = (password: string) => post<AppSetup>(EP.secAppSetup, { password });
export const appConfirm = (code: string) => post<{ method: 'APP'; recovery_codes: string[]; recovery_codes_left: number }>(EP.secAppConfirm, { code });
export const appDisable = (password: string, code: string) => post<{ method: 'EMAIL' }>(EP.secAppDisable, { password, code });
export const newRecoveryCodes = (password: string) => post<{ recovery_codes: string[]; recovery_codes_left: number }>(EP.secRecoveryCodes, { password });
export const googleUnlink = (password: string) => post<{ google_linked: false }>(EP.secGoogleUnlink, { password });

/** Admin, perm employee.update. allow_skip: their next sign-in within 24 hours needs no code (once). 403 for the company owner. */
export const resetTwoFactor = (employee_id: number, allow_skip: boolean) =>
  post<{ user_id: number; devices_forgotten: number; skip_until: string | null }>(EP.secTwoFactorReset, { employee_id, allow_skip });
/** Admin, perm employee.update: unlock a login locked by wrong passwords (batch 57). */
export const unlockLogin = (employee_id: number) => post(EP.secUnlock, { employee_id });

/** purpose: EMAIL_VERIFICATION | FORGOT_PASSWORD | LOGIN | CHANGE_EMAIL */
export const sendOtp = (email: string, purpose: string) =>
  post<{ expires_at: string }>(EP.sendOtp, { email, purpose });

/** batch 64: second_step.required -> forgot-password also needs totp_code or recovery_code */
export interface SecondStep { required: boolean; methods?: ('APP' | 'RECOVERY')[]; message?: string }
export const verifyOtp = (email: string, otp: string, purpose: string) =>
  post<{ remaining_attempts?: number; second_step?: SecondStep } | null>(EP.verifyOtp, { email, otp, purpose });

export const forgotPassword = (email: string, new_password: string, confirm_password: string, second?: { totp_code?: string; recovery_code?: string }) =>
  post<{ remaining_attempts?: number; second_step?: SecondStep } | null>(EP.forgotPassword, { email, new_password, confirm_password, ...(second ?? {}) });

export const changePassword = (old_password: string, new_password: string, confirm_password: string) =>
  post(EP.changePassword, { old_password, new_password, confirm_password });

// ---------------------------------------------------------------- profile
export const myProfile = (organizationId?: number) => post<Profile>(EP.myProfile, {}, {}, organizationId);

/** Name + photo editable. email / mobile only when given (employees: read only). */
export function updateMyProfile(
  fields: { first_name?: string; last_name?: string; email?: string; mobile?: string; remove_profile_photo?: boolean },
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
