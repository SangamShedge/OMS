/** One function per super admin endpoint. */
import { EP } from '../config/api';
import { post, postBlob, postForm } from '../core/http';
import type { UploadPart } from '../core/http';
import type {
  AuditRow, Backup, District, ImportResult, Organization, PincodeLookup, PostOffice, PincodeRow, PincodeStatus, Profile, RateConfig, Role, Slab, State,
  SupportSettings, SupportSummary, Taluka, TaxRule, TicketDetail, TicketRow, User,
  CleanupPreview, CodeCheck, CodeSetPreview, OrgStatus, OrgStatusHistory, Orphans, RenumberPreview, StatusRequest, StorageLog, StoragePolicy, StorageScan, StorageUsage,
} from './models';

const photo = (field: string, f?: File | null): UploadPart[] => (f ? [{ field, file: f }] : []);

// ---------------------------------------------------------------- auth + profile
export const login = (username: string, password: string) => post<{ access: string; refresh: string; user: User }>(EP.login, { username, password });
export const sendOtp = (email: string) => post(EP.sendOtp, { email, purpose: 'FORGOT_PASSWORD' });
export const verifyOtp = (email: string, otp: string) => post(EP.verifyOtp, { email, otp, purpose: 'FORGOT_PASSWORD' });
export const forgotPassword = (email: string, new_password: string, confirm_password: string) => post(EP.forgotPassword, { email, new_password, confirm_password });
export const changePassword = (old_password: string, new_password: string, confirm_password: string) => post(EP.changePassword, { old_password, new_password, confirm_password });
export const myProfile = () => post<Profile>(EP.myProfile, {});
export const myProfileUpdate = (f: Record<string, unknown>, file?: File | null) => postForm<User>(EP.myProfileUpdate, f, photo('profile_photo', file));
export const logoutAll = () => post<{ sessions_ended?: number }>(EP.logoutAll, {});
export const myOrganizations = () => post<Organization[]>(EP.myOrganizations, {});

// ---------------------------------------------------------------- users
export const userList = () => post<User[]>(EP.userList, {});
export const userDetail = (id: number) => post<User>(EP.userDetail, { id });
export const userCreate = (f: Record<string, unknown>, file?: File | null) => postForm<User>(EP.register, f, photo('profile_photo', file));
export const userUpdate = (id: number, f: Record<string, unknown>, file?: File | null) => postForm<User>(EP.userUpdate, { id, ...f }, photo('profile_photo', file));
export const userDeactivate = (id: number) => post(EP.userDeactivate, { id });

// ---------------------------------------------------------------- roles
export const roleList = () => post<Role[]>(EP.roleList, {});
export const roleDetail = (id: number) => post<Role>(EP.roleDetail, { id });
export const roleCreate = (name: string) => post<Role>(EP.roleCreate, { name });
export const roleUpdate = (id: number, f: { name?: string; is_active?: boolean }) => post<Role>(EP.roleUpdate, { id, ...f });
export const roleDelete = (id: number) => post(EP.roleDelete, { id });

// ---------------------------------------------------------------- organizations
/** Batch 50: status ACTIVE | SUSPENDED | CLOSED | ALL (the server returns only active companies when it is left out). */
export const orgList = (status?: string) => post<Organization[]>(EP.orgList, status ? { status } : {});
export const orgDetail = (id: number) => post<Organization>(EP.orgDetail, { id });
/** Multipart: DRF reads a missing boolean as false, so is_active is sent explicitly. */
export const orgCreate = (f: Record<string, unknown>, logo?: File | null) => postForm<Organization>(EP.orgCreate, { ...f, is_active: true }, photo('logo', logo));
export interface OwnerResult { organization_id: number; owner_id: number; owner_username: string; owner_email: string; membership_created: boolean }
export const orgAssignOwner = (organization_id: number, user_id: number) => post<OwnerResult>(EP.orgAssignOwner, { organization_id, user_id });
export interface MemberResult { membership_id: number; organization_id: number; user_id: number; username: string; email: string; role: string; is_active: boolean }
export const orgAssignUser = (organization_id: number, user_id: number, role_id: number) => post<MemberResult>(EP.orgAssignUser, { organization_id, user_id, role_id });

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
// batch 43: post offices (always paged), export (file), correction import (preview, then confirm)
export const officeList = (f: Record<string, unknown>) => post<PostOffice[]>(EP.officeList, Object.fromEntries(Object.entries(f).filter(([, v]) => v !== '' && v !== null && v !== undefined)));
export const officeDetail = (id: number) => post<PostOffice>(EP.officeDetail, { id });
export const officeCreate = (f: Record<string, unknown>) => post<PostOffice>(EP.officeCreate, f);
export const officeUpdate = (id: number, f: Record<string, unknown>) => post<PostOffice>(EP.officeUpdate, { id, ...f });
export const officeDelete = (id: number) => post(EP.officeDelete, { id });
export const locExport = (f: Record<string, unknown>) => postBlob(EP.locExport, f, `location_master_${new Date().toISOString().slice(0, 10).replace(/-/g, '')}${f.format === 'csv' ? '_pincodes.csv' : '.xlsx'}`);
export const locImport = (file: File, confirm: boolean) => postForm<ImportResult>(EP.locImport, confirm ? { confirm: true } : {}, [{ field: 'file', file }]);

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
export const supportSettings = (f: Partial<Pick<SupportSettings, 'first_response_hours' | 'resolution_hours' | 'auto_close_days'>> = {}) =>
  post<SupportSettings>(EP.suSettings, f);

// ---------------------------------------------------------------- audit log
/** Every company. organization_id: an id, or "none" for platform-level entries. Paged with page / page_size. */
export const auditList = (f: Record<string, unknown>) => post<AuditRow[]>(EP.suAuditList, f);

// ---------------------------------------------------------------- batch 50: company status
export const statusRequests = (f: { status?: string; request_type?: string; organization_id?: number }) =>
  post<StatusRequest[]>(EP.orgStatusRequests, Object.fromEntries(Object.entries(f).filter(([, v]) => v)));
export const statusReview = (request_id: number, approve: boolean, review_note?: string) => post<StatusRequest>(EP.orgStatusReview, { request_id, approve, ...(review_note ? { review_note } : {}) });
export const orgSetStatus = (organization_id: number, status: OrgStatus, reason: string) => post(EP.orgSetStatus, { organization_id, status, reason });
export const orgStatusHistory = (organization_id: number) => post<OrgStatusHistory>(EP.orgStatusHistory, { organization_id });

// ---------------------------------------------------------------- batch 51: company codes
export const codeCheck = (f: { letters?: string; organization_id?: number; name?: string }) => post<CodeCheck>(EP.orgCodeCheck, Object.fromEntries(Object.entries(f).filter(([, v]) => v)));
export const orgSetCode = (organization_id: number, letters: string, confirm = false) => post<CodeSetPreview>(EP.orgSetCode, { organization_id, letters, ...(confirm ? { confirm: true } : {}) });
export const orgRenumber = (organization_id: number, confirm = false) => post<RenumberPreview>(EP.orgRenumber, { organization_id, ...(confirm ? { confirm: true } : {}) });

// ---------------------------------------------------------------- batch 48: storage
export const storageUsage = () => post<StorageUsage>(EP.storageUsage, {});
export const storageRefresh = () => post<Partial<StorageScan>>(EP.storageRefresh, {});
export const storagePolicies = () => post<StoragePolicy[]>(EP.storagePolicies, {});
export const storagePoliciesSave = (policies: { category: string; enabled?: boolean; retention_days?: number; keep_last?: number }[]) => post<StoragePolicy[]>(EP.storagePolicies, { policies });
type CleanupBody = { category: string; older_than_days?: number; keep_last?: number; organization_id?: number };
const cleanBody = (f: CleanupBody) => Object.fromEntries(Object.entries(f).filter(([, v]) => v !== undefined && v !== null && v !== ''));
export const storagePreview = (f: CleanupBody) => post<CleanupPreview>(EP.storagePreview, cleanBody(f));
export const storageRun = (f: CleanupBody) => post<StorageLog>(EP.storageRun, { ...cleanBody(f), confirm: true });
export const storageOrphans = () => post<Orphans>(EP.storageOrphans, {});
export const storageOrphansDelete = () => post<StorageLog>(EP.storageOrphansDelete, { confirm: true });
export const storageLogs = (f: { run_type?: string; category?: string; status?: string }) => post<StorageLog[]>(EP.storageLogs, Object.fromEntries(Object.entries(f).filter(([, v]) => v)));
