/**
 * ONE place for the server address and every endpoint the super admin console calls.
 * Every endpoint here is tagged #SU in the backend urls.py files.
 */
const env = import.meta.env;

/** Backend root WITH a trailing slash. Set VITE_API_BASE_URL in .env.local. */
export const API_BASE_URL: string = withSlash(env.VITE_API_BASE_URL || 'https://crummy-gestation-unrigged.ngrok-free.dev/');

/** Prefix for file paths such as "users/profile/abc.jpg" (S3 bucket or CDN). Full URLs are used as they are. */
export const MEDIA_BASE_URL: string = env.VITE_MEDIA_BASE_URL ? withSlash(env.VITE_MEDIA_BASE_URL) : '';

function withSlash(v: string) { return v.endsWith('/') ? v : `${v}/`; }

export const EP = {
  // auth + profile (shared #E #A #SU)
  login: 'accounts/login/',
  refresh: 'accounts/refresh-token/',
  logout: 'accounts/logout/',
  logoutAll: 'accounts/logout-all/',
  changePassword: 'accounts/change-password/',
  forgotPassword: 'accounts/forgot-password/',
  sendOtp: 'accounts/send-otp/',
  verifyOtp: 'accounts/verify-otp/',
  myProfile: 'accounts/my-profile/',
  myProfileUpdate: 'accounts/my-profile/update/',
  myOrganizations: 'accounts/organization/my-organizations/',

  // users
  register: 'accounts/register/',
  userList: 'accounts/user/list/',
  userDetail: 'accounts/user/detail/',
  userUpdate: 'accounts/user/update/',
  userDeactivate: 'accounts/user/deactivate/',

  // global roles
  roleCreate: 'accounts/role/create/',
  roleList: 'accounts/role/list/',
  roleDetail: 'accounts/role/detail/',
  roleUpdate: 'accounts/role/update/',
  roleDelete: 'accounts/role/delete/',

  // organizations
  orgCreate: 'accounts/organization/create/',
  orgList: 'accounts/organization/list/',
  orgDetail: 'accounts/organization/detail/',
  orgAssignOwner: 'accounts/organization/assign-owner/',
  orgAssignUser: 'accounts/organization/assign-user/',

  // database backups
  backupCreate: 'accounts/database/backup/create/',
  backupList: 'accounts/database/backup/list/',
  backupDownload: 'accounts/database/backup/download/',
  backupRestore: 'accounts/database/backup/restore/',

  // location master
  stateCreate: 'location_master/states/create/',
  stateDeactivate: 'location_master/states/deactivate/',
  stateList: 'location_master/states/list/',
  stateUpdate: 'location_master/states/update/',
  districtCreate: 'location_master/districts/create/',
  districtDeactivate: 'location_master/districts/deactivate/',
  districtList: 'location_master/districts/list/',
  districtUpdate: 'location_master/districts/update/',
  talukaCreate: 'location_master/talukas/create/',
  talukaDeactivate: 'location_master/talukas/deactivate/',
  talukaList: 'location_master/talukas/list/',
  talukaUpdate: 'location_master/talukas/update/',
  pincodeLookup: 'location_master/pincode/lookup/',
  pincodeSearch: 'location_master/pincode/search/',
  pincodeStatus: 'location_master/pincode/status/',

  // payroll statutory (platform defaults)
  rateList: 'payroll/statutory-rate-configs/list/',
  rateCreate: 'payroll/statutory-rate-configs/create/',
  rateUpdate: 'payroll/statutory-rate-configs/update/',
  slabList: 'payroll/statutory-slabs/list/',
  slabCreate: 'payroll/statutory-slabs/create/',
  slabUpdate: 'payroll/statutory-slabs/update/',

  // income tax rules
  taxRuleList: 'tax/rules/list/',
  taxRuleSave: 'tax/rules/save/',

  // platform support (batch 34)
  suTicketList: 'support/su/tickets/list/',
  suTicketDetail: 'support/su/tickets/detail/',
  suTicketReply: 'support/su/tickets/reply/',
  suTicketAssign: 'support/su/tickets/assign/',
  suTicketUpdate: 'support/su/tickets/update/',
  suSummary: 'support/su/summary/',
  suSettings: 'support/su/settings/',

  // audit log (batch 41)
  suAuditList: 'audit/su/list/',

  // batch 43: post offices, export / import
  officeList: 'location_master/pincode/list/',
  officeDetail: 'location_master/pincode/detail/',
  officeCreate: 'location_master/pincode/create/',
  officeUpdate: 'location_master/pincode/update/',
  officeDelete: 'location_master/pincode/delete/',
  locExport: 'location_master/export/',
  locImport: 'location_master/import/',

  // batch 48: storage
  stUsage: 'storage/su/usage/',
  stRefresh: 'storage/su/usage/refresh/',
  stPolicies: 'storage/su/policies/',
  stPreview: 'storage/su/cleanup/preview/',
  stRun: 'storage/su/cleanup/run/',
  stOrphans: 'storage/su/orphans/',
  stOrphansDelete: 'storage/su/orphans/delete/',
  stLogs: 'storage/su/logs/',

  // batch 50-52: company status, letters, defaults
  orgStatusRequests: 'accounts/organization/su/status-requests/',
  orgStatusReview: 'accounts/organization/su/status-requests/review/',
  orgSetStatus: 'accounts/organization/su/set-status/',
  orgStatusHistory: 'accounts/organization/su/status-history/',
  orgCodeCheck: 'accounts/organization/su/code-check/',
  orgSetCode: 'accounts/organization/su/set-code/',
  orgRenumber: 'accounts/organization/su/renumber-employees/',
  orgApplyDefaults: 'accounts/organization/su/apply-defaults/',

  // batch 52: platform setup
  setupStatus: 'accounts/platform/setup/status/',
  setupRun: 'accounts/platform/setup/run/',
  platformRenumber: 'accounts/platform/renumber/',
} as const;

/** Paths sent without the Authorization header. */
export const PUBLIC_PATHS: string[] = [EP.login, EP.refresh, EP.forgotPassword, EP.sendOtp, EP.verifyOtp];
