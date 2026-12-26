/**
 * ONE place for the server address and every endpoint the super admin console calls.
 * Every endpoint here is tagged #SU in the backend urls.py files.
 */
const env = import.meta.env;

/** Backend root WITH a trailing slash. Set VITE_API_BASE_URL in .env.local. */
// export const API_BASE_URL: string = withSlash(env.VITE_API_BASE_URL || 'https://crummy-gestation-unrigged.ngrok-free.dev/');
export const API_BASE_URL: string = withSlash(env.VITE_API_BASE_URL || 'https://api.myofficehrms.com/');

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
  userReactivate: 'accounts/user/reactivate/',
  userLookup: 'accounts/user/lookup/',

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

  // batch 53: owner sign-in reset
  orgOwnerLogin: 'accounts/organization/su/owner-login/',

  // batch 54: plans & subscriptions
  subModules: 'subscriptions/su/modules/',
  subPlansList: 'subscriptions/su/plans/list/',
  subPlansSave: 'subscriptions/su/plans/save/',
  subPlansSetActive: 'subscriptions/su/plans/set-active/',
  subSettings: 'subscriptions/su/settings/',
  subCompaniesList: 'subscriptions/su/companies/list/',
  subCompanyDetail: 'subscriptions/su/company/detail/',
  subCompanyAssignPlan: 'subscriptions/su/company/assign-plan/',
  subCompanyExtendTrial: 'subscriptions/su/company/extend-trial/',
  subCompanySetStatus: 'subscriptions/su/company/set-status/',
  subOverrideAdd: 'subscriptions/su/overrides/add/',
  subOverrideRemove: 'subscriptions/su/overrides/remove/',
  subCompanyStorage: 'subscriptions/su/company/storage/',
  subDashboard: 'subscriptions/su/dashboard/',

  // batch 55: billing, invoices, revenue, refunds
  billProfile: 'subscriptions/su/billing/profile/',
  billRevenue: 'subscriptions/su/revenue/',
  billInvList: 'subscriptions/su/invoices/list/',
  billInvDetail: 'subscriptions/su/invoices/detail/',
  billInvPdf: 'subscriptions/su/invoices/pdf/',
  billInvCreate: 'subscriptions/su/invoices/create/',
  billInvVoid: 'subscriptions/su/invoices/void/',
  billInvRecordPay: 'subscriptions/su/invoices/record-payment/',
  billInvReminder: 'subscriptions/su/invoices/send-reminder/',
  billPayRefund: 'subscriptions/su/payments/refund/',

  // batch 56: legal docs, sign-ups, data exports, data deletion
  suLegalList: 'subscriptions/su/legal/list/',
  suLegalPublish: 'subscriptions/su/legal/publish/',
  suLegalReport: 'subscriptions/su/legal/report/',          // batch 62
  suAppVersions: 'accounts/su/app-versions/',              // batch 62
  suSignupsList: 'subscriptions/su/signups/list/',
  suDataExportReq: 'subscriptions/su/data-export/request/',
  suDataExportList: 'subscriptions/su/data-export/list/',
  suDataExportDl: 'subscriptions/su/data-export/download/',
  suDeletionList: 'subscriptions/su/deletion/list/',
  suDeletionPreview: 'subscriptions/su/deletion/preview/',
  suDeletionRun: 'subscriptions/su/deletion/run/',

  // batch 57: leads + security
  suLeadsList: 'subscriptions/su/leads/list/',
  suLeadDetail: 'subscriptions/su/leads/detail/',
  suLeadUpdate: 'subscriptions/su/leads/update/',
  suLeadApprove: 'subscriptions/su/leads/approve/',
  suLeadReject: 'subscriptions/su/leads/reject/',
  suLeadLink: 'subscriptions/su/leads/link/',
  suSecuritySettings: 'accounts/su/security/settings/',
  secUnlock: 'accounts/security/unlock/',
  loginVerify2fa: 'accounts/login/verify-2fa/',
  loginResend2fa: 'accounts/login/resend-2fa/',
  // batch 57 / 61: my security, Google, authenticator app
  loginGoogle: 'accounts/login/google/',
  secMy: 'accounts/security/my/',
  secMyTwoFactor: 'accounts/security/my/two-factor/',
  secMyDevicesRevoke: 'accounts/security/my/devices/revoke/',
  secAppSetup: 'accounts/security/my/app-2fa/setup/',
  secAppConfirm: 'accounts/security/my/app-2fa/confirm/',
  secAppDisable: 'accounts/security/my/app-2fa/disable/',
  secRecoveryCodes: 'accounts/security/my/recovery-codes/',
  secGoogleUnlink: 'accounts/security/my/google/unlink/',
  secTwoFactorReset: 'accounts/security/two-factor/reset/',

  // batch 58: platform health
  suHealth: 'accounts/su/health/',

  // batch 59-60: no-plan companies, export delete, automatic backup
  suNoPlanList: 'subscriptions/su/no-plan/list/',
  suNoPlanAssign: 'subscriptions/su/no-plan/assign/',
  suDataExportDel: 'subscriptions/su/data-export/delete/',
  backupSettings: 'accounts/database/backup/settings/',

  // batch 59-60: platform notifications (bell in console)
  notifList: 'communications/notifications/list/',
  notifUnreadCount: 'communications/notifications/unread-count/',
  notifMarkRead: 'communications/notifications/mark-read/',
  notifMarkAllRead: 'communications/notifications/mark-all-read/',
  notifDelete: 'communications/notifications/delete/',
} as const;

/** Paths sent without the Authorization header. */
export const PUBLIC_PATHS: string[] = [EP.login, EP.loginGoogle, EP.loginVerify2fa, EP.loginResend2fa, EP.refresh, EP.forgotPassword, EP.sendOtp, EP.verifyOtp];
