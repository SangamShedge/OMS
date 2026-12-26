/** One function per super admin endpoint. */
import { EP } from '../config/api';
import { post, postBlob, postForm } from '../core/http';
import type { UploadPart } from '../core/http';
import type {
  AuditRow, Backup, District, Organization, PincodeLookup, PincodeRow, PincodeStatus, Profile, RateConfig, Role, Slab, State,
  SupportSettings, SupportSummary, Taluka, TaxRule, TicketDetail, TicketRow, User,
  CodeCheck, DefaultsResult, ImportResult, Office, OrgStatus, RenumberPreview, SetCodePreview, SetupResult,
  StatusHistory, StatusRequest, StLog, StOrphans, StPolicy, StPreview, StUsage,
  SubCompanyDetail, SubCompanyRow, SubCompanyStorage, SubDashboard, SubModulesResponse, SubPlan, SubSettings, UserLookupResult,
} from './models';

const photo = (field: string, f?: File | null): UploadPart[] => (f ? [{ field, file: f }] : []);

// ---------------------------------------------------------------- auth + profile
export interface TwoFactorChallenge {
  two_factor_required: true;
  challenge_token: string;
  /** batch 61: EMAIL | APP; methods lists what else works (EMAIL, RECOVERY). */
  channel?: 'EMAIL' | 'APP' | string;
  methods?: string[];
  email_sent?: boolean;
  sent_to?: string;
  expires_in_minutes?: number;
  trust_device_days?: number;
}
export interface LoginSuccess { access: string; refresh: string; user: User; trusted_device_token?: string }
export const login = (username: string, password: string, trusted_device_token?: string | null) =>
  post<LoginSuccess | TwoFactorChallenge>(EP.login, { username, password, ...(trusted_device_token ? { trusted_device_token } : {}) });
/** "Continue with Google": the id_token from the Google button; answers like login/. */
export const loginGoogle = (id_token: string, trusted_device_token?: string | null) =>
  post<LoginSuccess | TwoFactorChallenge>(EP.loginGoogle, { id_token, ...(trusted_device_token ? { trusted_device_token } : {}) });
/** method RECOVERY = a recovery code instead of the app / email code. */
export const verify2fa = (challenge_token: string, code: string, trust_device: boolean, method?: 'RECOVERY') =>
  post<LoginSuccess>(EP.loginVerify2fa, { challenge_token, code, trust_device, ...(method ? { method } : {}) });
/** method EMAIL on an app sign-in = "Send code by email instead". */
export const resend2fa = (challenge_token: string, method?: 'EMAIL') =>
  post<Partial<TwoFactorChallenge>>(EP.loginResend2fa, { challenge_token, ...(method ? { method } : {}) });

// ---------------------------------------------------------------- my security (batch 57 + 61)
export interface TrustedDevice { id: number; user_agent?: string | null; ip?: string | null; created_at?: string; last_used_at?: string; expires_at?: string }
export interface MySecurity {
  two_factor_rule: string; two_factor_on: boolean; can_choose: boolean; my_choice: boolean;
  tier: 'SUPER_ADMIN' | 'ADMIN' | 'EMPLOYEE' | string; method: 'EMAIL' | 'APP' | string;
  app_allowed: boolean; email_allowed: boolean; app_configured: boolean; app_since: string | null; recovery_codes_left: number;
  google_available: boolean; google_linked: boolean; has_password: boolean; trust_device_days?: number;
  password_change_required?: boolean; password_changed_at?: string | null; trusted_devices: TrustedDevice[];
}
export interface AppSetup { otpauth_uri: string; secret: string; issuer?: string; account?: string; expires_in_minutes?: number }
export const mySecurity = () => post<MySecurity>(EP.secMy, {});
export const myTwoFactor = (enable: boolean, password?: string) => post<MySecurity>(EP.secMyTwoFactor, { enable, ...(password ? { password } : {}) });
export const myDeviceRevoke = (f: { device_id: number } | { all: true }) => post(EP.secMyDevicesRevoke, f);
export const appSetup = (password?: string) => post<AppSetup>(EP.secAppSetup, password ? { password } : {});
export const appConfirm = (code: string) => post<{ method: string; recovery_codes: string[] }>(EP.secAppConfirm, { code });
export const appDisable = (password: string | undefined, code: string) => post(EP.secAppDisable, { code, ...(password ? { password } : {}) });
export const newRecoveryCodes = (password?: string) => post<{ recovery_codes: string[] }>(EP.secRecoveryCodes, password ? { password } : {});
export const googleUnlink = (password: string) => post(EP.secGoogleUnlink, { password });
/** Super admin: reset any login's 2-step sign-in. allow_skip = one sign-in without a code within 24 hours. */
export const twoFactorReset = (user_id: number, allow_skip: boolean) =>
  post<{ devices_forgotten?: number; skip_until?: string | null }>(EP.secTwoFactorReset, { user_id, allow_skip });
export const sendOtp = (email: string) => post(EP.sendOtp, { email, purpose: 'FORGOT_PASSWORD' });
export const verifyOtp = (email: string, otp: string) => post(EP.verifyOtp, { email, otp, purpose: 'FORGOT_PASSWORD' });
/** batch 64: users with an authenticator app also send totp_code or recovery_code. */
export const forgotPassword = (email: string, new_password: string, confirm_password: string, second?: { totp_code?: string; recovery_code?: string }) =>
  post<{ remaining_attempts?: number; second_step?: { required: boolean; methods: string[]; message?: string } }>(EP.forgotPassword, { email, new_password, confirm_password, ...(second ?? {}) });
export const changePassword = (old_password: string, new_password: string, confirm_password: string) => post(EP.changePassword, { old_password, new_password, confirm_password });
export const myProfile = () => post<Profile>(EP.myProfile, {});
export const myProfileUpdate = (f: Record<string, unknown>, file?: File | null) => postForm<User>(EP.myProfileUpdate, f, photo('profile_photo', file));
export const logoutAll = () => post<{ sessions_ended?: number }>(EP.logoutAll, {});
export const myOrganizations = () => post<Organization[]>(EP.myOrganizations, {});

// ---------------------------------------------------------------- users
export const userList = (f: { status?: 'ACTIVE' | 'INACTIVE' | 'ALL'; search?: string } = {}) => post<User[]>(EP.userList, f);
export const userDetail = (id: number) => post<User>(EP.userDetail, { id });
export const userCreate = (f: Record<string, unknown>, file?: File | null) => postForm<User>(EP.register, f, photo('profile_photo', file));
export const userUpdate = (id: number, f: Record<string, unknown>, file?: File | null) => postForm<User>(EP.userUpdate, { id, ...f }, photo('profile_photo', file));
export const userDeactivate = (id: number) => post(EP.userDeactivate, { id });
export const userReactivate = (id: number, reason?: string) => post(EP.userReactivate, reason ? { id, reason } : { id });
export const userLookup = (f: { email?: string; mobile?: string; username?: string }) => post<UserLookupResult>(EP.userLookup, f);

// ---------------------------------------------------------------- roles
export const roleList = () => post<Role[]>(EP.roleList, {});
export const roleDetail = (id: number) => post<Role>(EP.roleDetail, { id });
export const roleCreate = (name: string) => post<Role>(EP.roleCreate, { name });
export const roleUpdate = (id: number, f: { name?: string; is_active?: boolean }) => post<Role>(EP.roleUpdate, { id, ...f });
export const roleDelete = (id: number) => post(EP.roleDelete, { id });

// ---------------------------------------------------------------- organizations
/** status: ACTIVE (default) | SUSPENDED | CLOSED | ALL (batch 50). */
export const orgList = (status: OrgStatus | 'ALL' = 'ALL') => post<Organization[]>(EP.orgList, { status });
export const orgDetail = (id: number) => post<Organization>(EP.orgDetail, { id });
/** Multipart: DRF reads a missing boolean as false, so is_active is sent explicitly. */
export const orgCreate = (f: Record<string, unknown>, logo?: File | null) => postForm<Organization>(EP.orgCreate, { ...f, is_active: true }, photo('logo', logo));
export interface OwnerResult { organization_id: number; owner_id: number; owner_username: string; owner_email: string; membership_created: boolean }
export const orgAssignOwner = (organization_id: number, user_id: number) => post<OwnerResult>(EP.orgAssignOwner, { organization_id, user_id });
export interface MemberResult { membership_id: number; organization_id: number; user_id: number; username: string; email: string; role: string; is_active: boolean }
export const orgAssignUser = (organization_id: number, target: { user_id?: number; email?: string; mobile?: string }, role_id?: number | null) =>
  post<MemberResult>(EP.orgAssignUser, { organization_id, ...target, ...(role_id ? { role_id } : {}) });
export const orgOwnerLogin = (organization_id: number) => post(EP.orgOwnerLogin, { organization_id });

// ---------------------------------------------------------------- backups
export const backupList = () => post<{ total_backups: number; backups: Backup[] }>(EP.backupList, {});
export const backupCreate = () => post<Backup>(EP.backupCreate, {});
export const backupDownload = (b: Backup) => postBlob(EP.backupDownload, { id: b.id }, b.file_name || `backup_${b.id}.sql`);
export const backupRestore = (file: File, confirmation: string) => postForm<{ file_name: string; restored_at: string }>(EP.backupRestore, { confirmation }, [{ field: 'file', file }]);

// ---------------------------------------------------------------- locations
/** include_inactive (super admin, batch 42) also returns deactivated rows so they can be re-activated. */
const listBody = (base: Record<string, unknown>, search: string, inactive: boolean) => ({ ...base, ...(search ? { search } : {}), ...(inactive ? { include_inactive: true } : {}) });
export const stateList = (search = '', inactive = false) => post<State[]>(EP.stateList, listBody({}, search, inactive));
export const stateCreate = (state_code: string, state_name: string) => post<State>(EP.stateCreate, { state_code, state_name });
export const stateUpdate = (state_id: number, f: { state_name?: string; state_code?: string; is_active?: boolean }) => post<State>(EP.stateUpdate, { state_id, ...f });
export const stateDeactivate = (state_id: number) => post(EP.stateDeactivate, { state_id });
export const districtList = (state_id: number, search = '', inactive = false) => post<District[]>(EP.districtList, listBody({ state_id }, search, inactive));
export const districtCreate = (state_id: number, district_name: string) => post<District>(EP.districtCreate, { state_id, district_name });
export const districtUpdate = (district_id: number, f: { district_name?: string; is_active?: boolean }) => post<District>(EP.districtUpdate, { district_id, ...f });
export const districtDeactivate = (district_id: number) => post(EP.districtDeactivate, { district_id });
export const talukaList = (district_id: number, search = '', inactive = false) => post<Taluka[]>(EP.talukaList, listBody({ district_id }, search, inactive));
export const talukaCreate = (district_id: number, taluka_name: string) => post<Taluka>(EP.talukaCreate, { district_id, taluka_name });
/** district_id moves the taluka (and its pincode offices) to another district. */
export const talukaUpdate = (taluka_id: number, f: { taluka_name?: string; district_id?: number; is_active?: boolean }) => post<Taluka>(EP.talukaUpdate, { taluka_id, ...f });
export const talukaDeactivate = (taluka_id: number) => post(EP.talukaDeactivate, { taluka_id });
export const pincodeLookup = (pincode: string) => post<PincodeLookup>(EP.pincodeLookup, { pincode });
export const pincodeSearch = (search: string, state_id?: number | null, limit = 30) =>
  post<PincodeRow[]>(EP.pincodeSearch, state_id ? { search, state_id, limit } : { search, limit });
export const pincodeStatus = () => post<PincodeStatus>(EP.pincodeStatus, {});

// ---------------------------------------------------------------- statutory
export const rateList = (f: { component_code?: string; organization_id?: number; include_federal?: boolean } = {}) => post<RateConfig[]>(EP.rateList, f);
export const rateCreate = (f: Record<string, unknown>) => post<RateConfig>(EP.rateCreate, f);
export const rateUpdate = (id: number, f: Record<string, unknown>) => post<RateConfig>(EP.rateUpdate, { id, ...f });
export const slabList = (f: { slab_type?: string; state_id?: number } = {}) => post<Slab[]>(EP.slabList, f);
export const slabCreate = (f: Record<string, unknown>) => post<Slab>(EP.slabCreate, f);
export const slabUpdate = (id: number, f: Record<string, unknown>) => post<Slab>(EP.slabUpdate, { id, ...f });

// ---------------------------------------------------------------- tax rules
export const taxRuleList = (tax_year?: number) => post<TaxRule[]>(EP.taxRuleList, tax_year ? { tax_year } : {});
export const taxRuleSave = (f: Record<string, unknown>) => post<TaxRule>(EP.taxRuleSave, f);

// ---------------------------------------------------------------- platform support
export const ticketList = (f: Record<string, unknown>) => post<TicketRow[]>(EP.suTicketList, f);
export const ticketDetail = (ticket_id: number) => post<TicketDetail>(EP.suTicketDetail, { ticket_id });
export const ticketReply = (ticket_id: number, body: string, internal: boolean, status: string, files: File[]) =>
  postForm<TicketDetail>(EP.suTicketReply, { ticket_id, body, internal, status: status || undefined }, files.map((file) => ({ field: 'attachments', file })));
export const ticketAssign = (ticket_id: number, assigned_to: number | null) => post<TicketDetail>(EP.suTicketAssign, { ticket_id, assigned_to });
export const ticketUpdate = (ticket_id: number, f: { status?: string; priority?: string; category?: string }) => post<TicketDetail>(EP.suTicketUpdate, { ticket_id, ...f });
export const supportSummary = (from_date?: string, to_date?: string) =>
  post<SupportSummary>(EP.suSummary, { ...(from_date ? { from_date } : {}), ...(to_date ? { to_date } : {}) });
export const supportSettings = (f: Partial<Pick<SupportSettings, 'first_response_hours' | 'resolution_hours' | 'auto_close_days' | 'alert_emails' | 'alert_email_events' | 'daily_digest'>> = {}) =>
  post<SupportSettings>(EP.suSettings, f);
export const stRunCleanup = (body: Record<string, unknown>) => post<unknown>(EP.stRun, body);

// ---------------------------------------------------------------- platform notifications (batch 59-60)
export interface PlatformNotif {
  id: number;
  event?: string;
  event_code?: string;
  title: string;
  message?: string;
  body?: string;
  is_read: boolean;
  created_at: string;
  reference_type?: string | null;
  reference_id?: number | null;
}
export interface PlatformNotifPage {
  unread_count: number;
  notifications: PlatformNotif[];
  has_more?: boolean;
}
export const notifList = (f: Record<string, unknown> = { limit: 15 }) => post<PlatformNotifPage>(EP.notifList, f);
export const notifUnreadCount = () => post<{ count?: number; unread_count?: number }>(EP.notifUnreadCount, {});
export const notifMarkRead = (notification_id: number) => post(EP.notifMarkRead, { notification_ids: [notification_id] });
export const notifMarkAllRead = () => post(EP.notifMarkAllRead, {});
export const notifDelete = (notification_ids: number[]) => post(EP.notifDelete, { notification_ids });

// ---------------------------------------------------------------- audit log
/** Every company. organization_id: an id, or "none" for platform-level entries. Paged with page / page_size. */
export const auditList = (f: Record<string, unknown>) => post<AuditRow[]>(EP.suAuditList, f);

// ---------------------------------------------------------------- post offices + export / import (batch 43)
export const officeList = (f: Record<string, unknown>) => post<Office[]>(EP.officeList, f);
export const officeDetail = (id: number) => post<Office>(EP.officeDetail, { id });
export const officeCreate = (f: Record<string, unknown>) => post<Office>(EP.officeCreate, f);
export const officeUpdate = (id: number, f: Record<string, unknown>) => post<Office>(EP.officeUpdate, { id, ...f });
export const officeDelete = (id: number) => post(EP.officeDelete, { id });
export const locExport = (f: Record<string, unknown>, fallback: string) => postBlob(EP.locExport, f, fallback);
export const locImport = (file: File, confirm: boolean) => postForm<ImportResult>(EP.locImport, confirm ? { confirm: true } : {}, [{ field: 'file', file }]);

// ---------------------------------------------------------------- storage (batch 48)
export const stUsage = () => post<StUsage>(EP.stUsage, {});
export const stRefresh = () => post(EP.stRefresh, {});
export const stPolicies = () => post<StPolicy[]>(EP.stPolicies, {});
export const stPoliciesSave = (policies: Record<string, unknown>[]) => post<StPolicy[]>(EP.stPolicies, { policies });
export const stPreview = (f: Record<string, unknown>) => post<StPreview>(EP.stPreview, f);
export const stRun = (f: Record<string, unknown>) => post<StLog>(EP.stRun, { ...f, confirm: true });
export const stOrphans = () => post<StOrphans>(EP.stOrphans, {});
export const stOrphansDelete = () => post<StLog>(EP.stOrphansDelete, { confirm: true });
export const stLogs = (f: Record<string, unknown>) => post<StLog[]>(EP.stLogs, f);

// ---------------------------------------------------------------- company status, letters, defaults (batch 50-52)
export const statusRequests = (f: Record<string, unknown>) => post<StatusRequest[]>(EP.orgStatusRequests, f);
export const statusReview = (request_id: number, approve: boolean, review_note: string) => post<StatusRequest>(EP.orgStatusReview, { request_id, approve, review_note });
export const setStatus = (organization_id: number, status: OrgStatus, reason: string) => post(EP.orgSetStatus, { organization_id, status, reason });
export const statusHistory = (organization_id: number) => post<StatusHistory>(EP.orgStatusHistory, { organization_id });
export const codeCheck = (f: { letters?: string; name?: string; organization_id?: number }) => post<CodeCheck>(EP.orgCodeCheck, f);
export const setCode = (organization_id: number, letters: string, confirm = false) => post<SetCodePreview>(EP.orgSetCode, { organization_id, letters, ...(confirm ? { confirm: true } : {}) });
export const renumberEmployees = (organization_id: number, confirm = false) => post<RenumberPreview>(EP.orgRenumber, { organization_id, ...(confirm ? { confirm: true } : {}) });
export const applyDefaults = (organization_id: number, starter_data: boolean, confirm = false) =>
  post<DefaultsResult>(EP.orgApplyDefaults, { organization_id, starter_data, ...(confirm ? { confirm: true } : {}) });

// ---------------------------------------------------------------- platform setup (batch 52)
export const setupStatus = (fix_outdated = false) => post<SetupResult>(EP.setupStatus, fix_outdated ? { fix_outdated } : {});
export const setupRun = (fix_outdated = false) => post<SetupResult>(EP.setupRun, { confirm: true, ...(fix_outdated ? { fix_outdated } : {}) });

// ---------------------------------------------------------------- plans & subscriptions (batch 54)
export const subModules = () => post<SubModulesResponse>(EP.subModules, {});
export const subPlansList = () => post<SubPlan[]>(EP.subPlansList, {});
export const subPlansSave = (f: Record<string, unknown>) => post<SubPlan>(EP.subPlansSave, f);
export const subPlansSetActive = (plan_id: number, is_active: boolean) => post<SubPlan>(EP.subPlansSetActive, { plan_id, is_active });
export const subSettings = (f: Record<string, unknown> = {}) => post<SubSettings>(EP.subSettings, f);
export const subCompaniesList = (f: { status?: string; plan_id?: number; search?: string; trial_ending_days?: number } = {}) => post<SubCompanyRow[]>(EP.subCompaniesList, f);
export const subCompanyDetail = (organization_id: number) => post<SubCompanyDetail>(EP.subCompanyDetail, { organization_id });
export const subCompanyAssignPlan = (f: { organization_id: number; plan_id: number; status?: string; period_end?: string; reason?: string }) => post(EP.subCompanyAssignPlan, f);
export const subCompanyExtendTrial = (f: { organization_id: number; days?: number; trial_ends_on?: string; reason?: string }) => post(EP.subCompanyExtendTrial, f);
export const subCompanySetStatus = (f: { organization_id: number; status: string; period_end?: string; reason?: string }) => post(EP.subCompanySetStatus, f);
export const subOverrideAdd = (f: { organization_id: number; kind: string; module?: string; value?: string | number | boolean; ends_on?: string; reason: string }) => post(EP.subOverrideAdd, f);
export const subOverrideRemove = (f: { override_id: number; organization_id?: number; reason: string }) => post(EP.subOverrideRemove, f);
export const subCompanyStorage = (organization_id: number) => post<SubCompanyStorage>(EP.subCompanyStorage, { organization_id });
export const subDashboard = () => post<SubDashboard>(EP.subDashboard, {});

// ---------------------------------------------------------------- billing (batch 55)
export const billProfile = (f: Record<string, unknown> = {}) => post<Record<string, unknown>>(EP.billProfile, f);
export const billRevenue = (f: { from?: string; to?: string } = {}) => post<Record<string, unknown>>(EP.billRevenue, f);
export const billInvList = (f: Record<string, unknown> = {}) => post<Record<string, unknown>[]>(EP.billInvList, f);
export const billInvDetail = (invoice_id: number) => post<Record<string, unknown>>(EP.billInvDetail, { invoice_id });
export const billInvPdf = (invoice_id: number, fallback = `invoice_${invoice_id}.pdf`) => postBlob(EP.billInvPdf, { invoice_id }, fallback);
export const billInvCreate = (f: Record<string, unknown>) => post<Record<string, unknown>>(EP.billInvCreate, f);
export const billInvVoid = (invoice_id: number, reason: string) => post(EP.billInvVoid, { invoice_id, reason });
export const billInvRecordPay = (f: { invoice_id: number; reference: string; paid_on?: string; note?: string }) => post(EP.billInvRecordPay, f);
export const billInvReminder = (invoice_id: number) => post(EP.billInvReminder, { invoice_id });
export const billPayRefund = (f: { payment_id: number; amount?: string | number; reason: string }) => post(EP.billPayRefund, f);

// ---------------------------------------------------------------- batch 56: legal, sign-ups, export, deletion
export const suLegalList = (kind?: string) => post<Record<string, unknown>[]>(EP.suLegalList, kind ? { kind } : {});
export const suLegalPublish = (f: {
  kind: string; version: string; title: string; content?: string; url?: string;
  audience?: 'OWNER' | 'ADMINS' | 'ALL'; requires_acceptance?: boolean; effective_from?: string; grace_days?: number;
  major_change?: boolean; change_summary?: string;
}) => post(EP.suLegalPublish, f);

/** batch 62: who accepted one document. */
export interface LegalReport {
  document: { id: number; kind: string; version: string; audience: string };
  required: number; accepted: number; pending: number;
  companies: { organization_id: number; name: string; required: number; accepted: number; pending: number; owner_accepted: boolean }[];
}
export const suLegalReport = (f: { document_id?: number; kind?: string }) => post<LegalReport>(EP.suLegalReport, f);

/** batch 62: mobile app versions (update prompts and forced updates). */
export interface AppVersionRow {
  platform: string; label: string; latest_version: string; min_supported_version: string;
  store_url: string; message: string; force_message: string; is_active: boolean; updated_at: string | null;
}
export const suAppVersions = (f: Partial<Omit<AppVersionRow, 'label' | 'updated_at'>> = {}) => post<AppVersionRow[]>(EP.suAppVersions, f);
export const suSignupsList = (f: { status?: string; search?: string } = {}) => post<Record<string, unknown>[]>(EP.suSignupsList, f);
export const suDataExportReq = (organization_id: number) => post(EP.suDataExportReq, { organization_id });
export const suDataExportList = (organization_id: number) => post<Record<string, unknown>[]>(EP.suDataExportList, { organization_id });
export const suDataExportDl = (export_id: number) => postBlob(EP.suDataExportDl, { export_id }, `company_export_${export_id}.zip`);
export const suDeletionList = () => post<Record<string, unknown>>(EP.suDeletionList, {});
export const suDeletionPreview = (organization_id: number) => post<Record<string, unknown>>(EP.suDeletionPreview, { organization_id });
export const suDeletionRun = (f: { organization_id: number; confirm_name: string; reason: string; before_retention?: boolean }) => post(EP.suDeletionRun, f);

// ---------------------------------------------------------------- batch 57: leads + security
export const suLeadsList = (f: Record<string, unknown> = {}) => post<Record<string, unknown>>(EP.suLeadsList, f);
export const suLeadDetail = (lead_id: number) => post<Record<string, unknown>>(EP.suLeadDetail, { lead_id });
export const suLeadUpdate = (f: { lead_id: number; status?: string; follow_up_on?: string; note?: string }) => post(EP.suLeadUpdate, f);
export const suLeadApprove = (f: { lead_id: number; plan_id: number; trial_days?: number; period_end?: string; organization_name?: string }) => post(EP.suLeadApprove, f);
export const suLeadReject = (f: { lead_id: number; reason: string; send_email?: boolean }) => post(EP.suLeadReject, f);
export const suLeadLink = (f: { lead_id: number; organization_id: number }) => post(EP.suLeadLink, f);
export interface SuSecurity {
  superadmin_2fa: boolean; superadmin_trust_device_days: number | string; force_admin_2fa: boolean; lockout_attempts: number | string;
  lockout_minutes: number | string; password_min_length: number | string; google_login_enabled: boolean; google_signup_enabled: boolean;
  superadmin_reset_app_code?: boolean; google_configured?: boolean; warnings?: string[]; updated_at?: string;
}
export const suSecurity = (f: Partial<SuSecurity> = {}) => post<SuSecurity>(EP.suSecuritySettings, f);
export const secUnlock = (user_id: number) => post(EP.secUnlock, { user_id });

// ---------------------------------------------------------------- batch 58: platform health
export const suHealth = (skip: string[] = []) => post<Record<string, unknown>>(EP.suHealth, skip.length ? { skip } : {});

// ---------------------------------------------------------------- batch 59-60: no-plan, export delete, auto backup
export const suNoPlanList = (f: { search?: string; include_inactive?: boolean } = {}) => post<Record<string, unknown>[]>(EP.suNoPlanList, f);
export const suNoPlanAssign = (f: { organization_ids: number[]; plan_id: number; start: 'TRIAL' | 'ACTIVE' | 'UNPAID'; trial_days?: number; period_end?: string; reason?: string }) =>
  post<Record<string, unknown>>(EP.suNoPlanAssign, f);
export const suDataExportDel = (export_id: number) => post(EP.suDataExportDel, { export_id });
export const backupSettings = (f: Record<string, unknown> = {}) => post<Record<string, unknown>>(EP.backupSettings, f);
