/**
 * ONE place for the server address and every endpoint path.
 * This is YOUR copy: later batches only give you lines to paste here.
 */

/** Backend root WITH a trailing slash. */
// export const API_BASE_URL: string = 'https://crummy-gestation-unrigged.ngrok-free.dev/';
export const API_BASE_URL: string = 'https://api.myofficehrms.com/';

/**
 * Prefix for file paths such as "users/profile/abc.jpg" (S3 bucket or CDN), with trailing slash.
 * Example: 'https://my-bucket.s3.ap-south-1.amazonaws.com/'
 * Values that already start with http:// or https:// are used as they are.
 */
export const MEDIA_BASE_URL: string = '';

/** Paths that must NOT get "organization_id" in the body. */
export const NO_ORG_ID_PREFIXES = [
  'accounts/login/',
  'accounts/refresh-token/',
  'accounts/logout/',
  'accounts/send-otp/',
  'accounts/verify-otp/',
  'accounts/forgot-password/',
  'accounts/change-password/',
  'accounts/logout-all/',
  'accounts/my-profile/update/',
  'accounts/organization/my-organizations/',
  'location_master/',
];

/** Paths that never get a Bearer token and never trigger a refresh. */
export const PUBLIC_PATHS = [
  'accounts/login/',
  'accounts/login/verify-2fa/',
  'accounts/login/resend-2fa/',
  'accounts/login/google/',
  'accounts/refresh-token/',
  'accounts/logout/',
  'accounts/send-otp/',
  'accounts/verify-otp/',
  'accounts/forgot-password/',
];

export const EP = {
  // accounts: auth
  login: 'accounts/login/',
  logout: 'accounts/logout/',
  logoutAll: 'accounts/logout-all/',
  refresh: 'accounts/refresh-token/',
  sendOtp: 'accounts/send-otp/',
  verifyOtp: 'accounts/verify-otp/',
  forgotPassword: 'accounts/forgot-password/',
  changePassword: 'accounts/change-password/',
  myProfile: 'accounts/my-profile/',
  myProfileUpdate: 'accounts/my-profile/update/',
  // accounts: organization
  myOrganizations: 'accounts/organization/my-organizations/',
  orgList: 'accounts/organization/list/', orgDetail: 'accounts/organization/detail/', orgDeactivate: 'accounts/organization/deactivate/', orgStatus: 'accounts/organization/status/', orgStatusRequest: 'accounts/organization/status-request/', orgStatusRequestCancel: 'accounts/organization/status-request/cancel/',
  organizationUpdate: 'accounts/organization/update/',
  // accounts: branches
  branchList: 'accounts/branch/list/',
  branchCreate: 'accounts/branch/create/',
  branchUpdate: 'accounts/branch/update/',
  branchDeactivate: 'accounts/branch/deactivate/',
  // accounts: access roles
  permissionList: 'accounts/permission/list/',
  accessRoleList: 'accounts/access-role/list/',
  accessRoleCreate: 'accounts/access-role/create/',
  accessRoleUpdate: 'accounts/access-role/update/',
  accessRoleDeactivate: 'accounts/access-role/deactivate/',
  // employees
  employeeList: 'employees/list/',
  employeeDetail: 'employees/detail/',
  employeeCreate: 'employees/create/',
  employeeUpdate: 'employees/update/',
  employeeMyProfile: 'employees/my-profile/', // the logged-in employee's own full record
  employeeCreateUser: 'employees/create-user/',
  employeeDeactivate: 'employees/deactivate/',
  employeeReactivate: 'employees/reactivate/',
  employeeDocUpload: 'employees/document/upload/',
  employeeDocDelete: 'employees/document/delete/',
  employeeDocUpdate: 'employees/document/update/', employeeDocTypes: 'employees/document/types/', employeeDocExpiring: 'employees/document/expiring/',
  employeePhotoReset: 'employees/photo/reset/', changeReqList: 'employees/change-requests/list/', changeReqReview: 'employees/change-requests/review/',
  employeeJobChange: 'employees/job-change/', employeeHistory: 'employees/history/', employeeEndingSoon: 'employees/ending-soon/', employeeCertificate: 'employees/certificate/',
  employeeResendLogin: 'employees/resend-login/',
  // batch 51: data import
  importTemplate: 'imports/templates/', importPreview: 'imports/preview/', importConfirm: 'imports/confirm/', importCancel: 'imports/cancel/',
  importList: 'imports/list/', importDetail: 'imports/detail/', importResultFile: 'imports/result-file/', importUndo: 'imports/undo/',
  departmentList: 'employees/department/list/',
  departmentCreate: 'employees/department/create/',
  departmentUpdate: 'employees/department/update/',
  departmentDeactivate: 'employees/department/deactivate/',
  designationList: 'employees/designation/list/',
  designationCreate: 'employees/designation/create/',
  designationUpdate: 'employees/designation/update/',
  designationDeactivate: 'employees/designation/deactivate/',
  // attendance
  attSettings: 'attendance/settings/',
  deviceList: 'attendance/device/list/',
  deviceCreate: 'attendance/device/create/',
  deviceUpdate: 'attendance/device/update/',
  deviceResetPassword: 'attendance/device/reset-password/',
  deviceDeactivate: 'attendance/device/deactivate/',
  shiftList: 'attendance/shifts/list/',
  shiftCreate: 'attendance/shifts/create/',
  shiftUpdate: 'attendance/shifts/update/',
  shiftDeactivate: 'attendance/shifts/deactivate/',
  assignList: 'attendance/shift-assignments/list/',
  assignCreate: 'attendance/shift-assignments/create/',
  assignUpdate: 'attendance/shift-assignments/update/',
  assignBulk: 'attendance/shift-assignments/bulk-assign/',
  assignPattern: 'attendance/shift-assignments/bulk-assign-pattern/',
  assignBulkClose: 'attendance/shift-assignments/bulk-close/',
  shiftSwapList: 'attendance/shift-swaps/list/',
  shiftSwapReview: 'attendance/shift-swaps/review/',
  shiftSwapRevoke: 'attendance/shift-swaps/cancel/organization/',
  attRegister: 'attendance/register/list/',
  attDetail: 'attendance/detail/',
  attList: 'attendance/list/',
  attBulkAbsent: 'attendance/bulk-mark-absent/',
  correctionList: 'attendance/corrections/list/',
  correctionReview: 'attendance/corrections/review/',
  correctionMissedDay: 'attendance/corrections/missed-day/',
  correctionCancel: 'attendance/corrections/cancel/',
  // leave
  leaveTypeList: 'leave/types/list/',
  leaveTypeCreate: 'leave/types/create/',
  leaveTypeUpdate: 'leave/types/update/',
  leaveTypeDeactivate: 'leave/types/deactivate/',
  leaveBalanceList: 'leave/balances/list/',
  leaveBalanceInit: 'leave/balances/initialize/',
  leaveBalanceCarry: 'leave/balances/carry-forward/',
  leaveBalanceAdjust: 'leave/balances/adjust/',
  leaveAppList: 'leave/applications/list/',
  leaveAppReview: 'leave/applications/review/',
  leaveAppCreateFor: 'leave/applications/create-for/',
  myAttendance: 'attendance/my-attendance/', myLeaveBalances: 'leave/balances/my/', myLeaveApps: 'leave/applications/my/', myLeaveCreate: 'leave/applications/create/', myLeaveCancel: 'leave/applications/cancel/my/',
  myPayslips: 'payroll/my/payslips/', myPayslipDownload: 'payroll/my/payslips/download/',
  leaveAppCancel: 'leave/applications/cancel/organization/',
  leaveTxnList: 'leave/transactions/list/',
  // calendar
  weeklyOffList: 'calendar/weekly-offs/list/',
  weeklyOffCreate: 'calendar/weekly-offs/create/',
  weeklyOffBulkCreate: 'calendar/weekly-offs/bulk-create/',
  weeklyOffUpdate: 'calendar/weekly-offs/update/',
  weeklyOffDeactivate: 'calendar/weekly-offs/deactivate/',
  // payroll (admin side)
  payrollSettings: 'payroll/settings/',
  dashboard: 'reports/dashboard/',
  reportList: 'reports/list/',
  reportBase: 'reports/', // + key + '/'  (attendance, leave, payroll, recruitment, employees, expenses, receivables, projects, helpdesk)
  payrollStatutory: 'payroll/statutory-settings/',
  componentList: 'payroll/components/list/',
  componentCreate: 'payroll/components/create/',
  componentDetail: 'payroll/components/detail/',
  componentUpdate: 'payroll/components/update/',
  componentDeactivate: 'payroll/components/deactivate/',
  structureList: 'payroll/structures/list/',
  structureCreate: 'payroll/structures/create/',
  structureUpdate: 'payroll/structures/update/',
  structureDeactivate: 'payroll/structures/deactivate/',
  salaryAssignList: 'payroll/assignments/list/',
  salaryAssignCreate: 'payroll/assignments/create/',
  salaryAssignUpdate: 'payroll/assignments/update/',
  salaryAssignBulk: 'payroll/assignments/bulk-assign/',
  salaryAssignBulkClose: 'payroll/assignments/bulk-close/',
  runPreview: 'payroll/runs/preview/',
  runCreate: 'payroll/runs/create/',
  runList: 'payroll/runs/list/',
  runDetail: 'payroll/runs/detail/',
  runGenerate: 'payroll/runs/generate/',
  runFinalize: 'payroll/runs/finalize/',
  runReopen: 'payroll/runs/reopen/',
  recordList: 'payroll/records/list/',
  recordUpdate: 'payroll/records/update-deductions/',
  paymentRecord: 'payroll/payments/record/',
  paymentBulk: 'payroll/payments/bulk-record/',
  paymentList: 'payroll/payments/list/',
  paymentVoid: 'payroll/payments/void/',
  payslipDownload: 'payroll/payslips/download/',
  payrollCalculator: 'payroll/calculator/',
  // batch 4: recruitment
  applicantCreate: 'recruitment/applicant/create/',
  applicantList: 'recruitment/applicant/list/',
  applicantDetail: 'recruitment/applicant/detail/',
  applicantUpdate: 'recruitment/applicant/update/',
  applicantStatus: 'recruitment/applicant/status-update/',
  applicantVerification: 'recruitment/applicant/verification/',
  applicantOnboarding: 'recruitment/applicant/onboarding/',
  applicantConvert: 'recruitment/applicant/convert/',
  offerLetterDownload: 'recruitment/applicant/offer-letter/download/',
  // clients, vendors
  clientCreate: 'clients/create/', clientList: 'clients/list/', clientDetail: 'clients/detail/', clientUpdate: 'clients/update/', clientDeactivate: 'clients/deactivate/',
  vendorCreate: 'vendors/create/', vendorList: 'vendors/list/', vendorDetail: 'vendors/detail/', vendorUpdate: 'vendors/update/', vendorDeactivate: 'vendors/deactivate/',
  // projects
  projectCreate: 'projects/create/', projectList: 'projects/list/', projectDetail: 'projects/detail/', projectUpdate: 'projects/update/', projectDeactivate: 'projects/deactivate/',
  teamCreate: 'projects/team-allocation/create/', teamList: 'projects/team-allocation/list/', teamDetail: 'projects/team-allocation/detail/',
  teamUpdate: 'projects/team-allocation/update/', teamDeactivate: 'projects/team-allocation/deactivate/', projectTeam: 'projects/team-allocation/project-team/',
  employeeProjects: 'projects/team-allocation/employee-projects/', assignHead: 'projects/team-allocation/assign-head/',
  myProjects: 'projects/my-projects/', myProjectsHead: 'projects/my-projects-as-head/', myProjectDetail: 'projects/my-project-detail/',
  myTasks: 'projects/task/my-tasks/',
  taskCreate: 'projects/task/create/', taskList: 'projects/task/list/', taskDetail: 'projects/task/detail/', taskUpdate: 'projects/task/update/',
  taskStatus: 'projects/task/status-update/', taskRate: 'projects/task/rate/', taskDeactivate: 'projects/task/deactivate/',
  // expenses
  expenseCreate: 'expenses/create/', expenseList: 'expenses/list/', expenseDetail: 'expenses/detail/', expenseUpdate: 'expenses/update/', expenseDeactivate: 'expenses/deactivate/',
  recurringCreate: 'expenses/recurring/create/', recurringList: 'expenses/recurring/list/', recurringDetail: 'expenses/recurring/detail/',
  recurringUpdate: 'expenses/recurring/update/', recurringDeactivate: 'expenses/recurring/deactivate/',
  entryCreate: 'expenses/recurring/entries/create/', entryUpdate: 'expenses/recurring/entries/update/', entryDeactivate: 'expenses/recurring/entries/deactivate/',
  reimbList: 'expenses/reimbursements/list/', reimbDetail: 'expenses/reimbursements/detail/', reimbReview: 'expenses/reimbursements/review/', reimbPay: 'expenses/reimbursements/mark-paid/',
  // batch 65: annual salary statement (financial year April - March)
  salaryStatement: 'payroll/salary-statement/', salaryStatementBulk: 'payroll/salary-statement/bulk/',
  // project payments
  ppCreate: 'payments/project/payment-create/', ppList: 'payments/project/payment-list/', ppDetail: 'payments/project/payment-detail/',
  ppUpdate: 'payments/project/payment-update/', ppCancel: 'payments/project/payment-cancel/',
  txCreate: 'payments/project/transaction/create/', txUpdate: 'payments/project/transaction/update/',
  ppByProject: 'payments/project/payments-details-by-project/',
  // batch 64: payment plan, receive payment, automatic reminders
  ppPlan: 'payments/project/payment-plan/', ppReceive: 'payments/project/receive-payment/', ppRemindSwitch: 'payments/project/reminders-switch/',
  ppRemindSettings: 'payments/reminder-settings/', ppRemindLog: 'payments/reminder-log/', ppReminder: 'payments/payment-reminder/', ppInvoice: 'payments/project-invoice/pdf-download/',
  // communications
  deviceTokenRegister: 'communications/device-token/register/',
  notifList: 'communications/notifications/list/', notifRead: 'communications/notifications/mark-read/', notifReadAll: 'communications/notifications/mark-all-read/',
  notifCount: 'communications/notifications/unread-count/', notifDelete: 'communications/notifications/delete/',
  annCreate: 'communications/announcements/create/', annList: 'communications/announcements/list/', annUpdate: 'communications/announcements/update/', annDeactivate: 'communications/announcements/deactivate/', annMy: 'communications/announcements/my/',
  chatMessages: 'communications/project-chat/messages/', chatSend: 'communications/project-chat/send/', chatDelete: 'communications/project-chat/delete/', chatSettings: 'communications/project-chat/settings/',
  calendarEmployee: 'calendar/employee/',
  holidayList: 'calendar/holidays/list/',
  holidayCreate: 'calendar/holidays/create/',
  holidayUpdate: 'calendar/holidays/update/',
  holidayDeactivate: 'calendar/holidays/deactivate/',
  holidayImport: 'calendar/holidays/bulk-import/',
  // helpdesk
  tkCatCreate: 'helpdesk/category/create/', tkCatList: 'helpdesk/category/list/', tkCatUpdate: 'helpdesk/category/update/', tkCatDeactivate: 'helpdesk/category/deactivate/', tkCatOptions: 'helpdesk/category/options/',
  tkCreate: 'helpdesk/ticket/create/', tkMy: 'helpdesk/ticket/my-tickets/', tkList: 'helpdesk/ticket/list/', tkDetail: 'helpdesk/ticket/detail/',
  tkAssign: 'helpdesk/ticket/assign/', tkUpdate: 'helpdesk/ticket/update/', tkStatus: 'helpdesk/ticket/status-update/', tkComment: 'helpdesk/ticket/comment/',
  // assets
  asCatCreate: 'assets/category/create/', asCatList: 'assets/category/list/', asCatUpdate: 'assets/category/update/', asCatDeactivate: 'assets/category/deactivate/',
  asCreate: 'assets/asset/create/', asList: 'assets/asset/list/', asDetail: 'assets/asset/detail/', asUpdate: 'assets/asset/update/',
  asAssign: 'assets/asset/assign/', asReturn: 'assets/asset/return/', asDeactivate: 'assets/asset/deactivate/', asMy: 'assets/asset/my-assets/',
  asDocUpload: 'assets/asset/document/upload/', asDocList: 'assets/asset/document/list/', asDocDelete: 'assets/asset/document/delete/', // batch 64
  // visitors
  vsCreate: 'visitors/visit/create/', vsList: 'visitors/visit/list/', vsDetail: 'visitors/visit/detail/', vsUpdate: 'visitors/visit/update/',
  vsCheckOut: 'visitors/visit/check-out/', vsDeactivate: 'visitors/visit/deactivate/', vsLookup: 'visitors/visit/lookup/', vsMy: 'visitors/visit/my-visitors/',
  // location master (read only)
  stateList: 'location_master/states/list/',
  districtList: 'location_master/districts/list/',
  talukaList: 'location_master/talukas/list/',
  pincodeLookup: 'location_master/pincode/lookup/',
  pincodeSearch: 'location_master/pincode/search/',
  // batch 27: gate pass
  gpList: 'gatepass/list/', gpDetail: 'gatepass/detail/', gpReview: 'gatepass/review/', gpIssue: 'gatepass/issue/',
  gpRevoke: 'gatepass/revoke/', gpSettings: 'gatepass/settings/',
  gpDeskList: 'gatepass/desk/list/', gpDeskOut: 'gatepass/desk/mark-out/', gpDeskIn: 'gatepass/desk/mark-in/',
  // batch 28-29: approval engine
  apWorkflows: 'approvals/workflows/', apInbox: 'approvals/inbox/', apDetail: 'approvals/detail/',
  apReview: 'approvals/review/', apCancel: 'approvals/cancel/',
  // batch 32: reporting managers
  apTeamPending: 'approvals/team/pending/', apTeamSummary: 'approvals/team/summary/', apManagerSettings: 'approvals/manager-settings/',
  myTeam: 'employees/my-team/',
  // batch 29: probation, comp-off, optional holidays, statutory rates in effect, arrears
  probationList: 'employees/probation/list/', probationConfirm: 'employees/probation/confirm/', probationExtend: 'employees/probation/extend/',
  compOffList: 'leave/comp-off/list/', compOffReview: 'leave/comp-off/review/',
  optHolidayList: 'calendar/optional-holidays/list/', optHolidayReview: 'calendar/optional-holidays/review/',
  statutoryEffective: 'payroll/statutory/effective/', structureDetail: 'payroll/structures/detail/',
  arrearsCalculate: 'payroll/arrears/calculate/', arrearsList: 'payroll/arrears/list/', arrearsCancel: 'payroll/arrears/cancel/',
  // batch 30: income tax (tax app)
  taxSettings: 'tax/settings/', taxDeclList: 'tax/declarations/list/', taxDeclDetail: 'tax/declarations/detail/',
  taxProofReview: 'tax/proofs/review/', taxRegimeSet: 'tax/regime/set/', taxWorksheet: 'tax/worksheet/',
  taxStatement: 'tax/statement/', taxForm138: 'tax/form138/',
  // batch 58: TDS challans, quarterly return, bulk statements
  taxChallansList: 'tax/challans/list/', taxChallansSave: 'tax/challans/save/', taxChallansDelete: 'tax/challans/delete/',
  taxReturn: 'tax/form138/return/', taxStatementsBulk: 'tax/statements/bulk/', taxStatementsEmail: 'tax/statements/email/',
  // batch 31: statutory returns from a pay run
  payrollVariance: 'payroll/reports/variance/', accountingJournal: 'payroll/accounting/journal/', accountingSettings: 'payroll/accounting/settings/',
  perfSettings: 'performance/settings/', perfCycleList: 'performance/cycles/list/', perfCycleSave: 'performance/cycles/save/', perfCycleActivate: 'performance/cycles/activate/', perfCycleClose: 'performance/cycles/close/',
  perfReviewList: 'performance/reviews/list/', perfReviewDetail: 'performance/reviews/detail/', perfReviewTeam: 'performance/reviews/team/', perfReviewManager: 'performance/reviews/manager/',
  perfFinalize: 'performance/reviews/finalize/', perfSendBack: 'performance/reviews/send-back/', perfGoalSave: 'performance/goals/save/', perfGoalDelete: 'performance/goals/delete/', perfReport: 'performance/report/',
  engSettings: 'engagement/settings/', engSurveyList: 'engagement/surveys/list/', engSurveySave: 'engagement/surveys/save/', engSurveyPublish: 'engagement/surveys/publish/', engSurveyClose: 'engagement/surveys/close/',
  engSurveyDelete: 'engagement/surveys/delete/', engSurveyResults: 'engagement/surveys/results/', engRecList: 'engagement/recognition/list/', engRecHide: 'engagement/recognition/hide/', engRecReport: 'engagement/recognition/report/',
  preboardingSend: 'recruitment/applicant/preboarding/send/', criteriaList: 'recruitment/interview-criteria/list/', criteriaSave: 'recruitment/interview-criteria/save/', scorecardSubmit: 'recruitment/interviews/scorecard/',
  referralSettings: 'recruitment/referrals/settings/', referralList: 'recruitment/referrals/list/', referralReview: 'recruitment/referrals/review/',
  pfEcr: 'payroll/statutory/reports/pf-ecr/', esiReturn: 'payroll/statutory/reports/esi/',
  ptReturn: 'payroll/statutory/reports/pt/', lwfReturn: 'payroll/statutory/reports/lwf/',
  // batch 31: exits and full & final settlement (exits app)
  exitList: 'exits/list/', exitDetail: 'exits/detail/', exitInitiate: 'exits/initiate/', exitReview: 'exits/review/',
  exitUpdate: 'exits/update/', exitWithdraw: 'exits/withdraw/', exitComplete: 'exits/complete/',
  exitChecklistUpdate: 'exits/checklist/update/', exitChecklistAdd: 'exits/checklist/add/', exitSettings: 'exits/settings/',
  fnfDetail: 'exits/fnf/detail/', fnfCalculate: 'exits/fnf/calculate/', fnfLineAdd: 'exits/fnf/line/add/',
  fnfLineRemove: 'exits/fnf/line/remove/', fnfApprove: 'exits/fnf/approve/', fnfReopen: 'exits/fnf/reopen/',
  fnfMarkPaid: 'exits/fnf/mark-paid/', fnfStatement: 'exits/fnf/statement/',
  // batch 19: payouts; batch 26: work diary (were literal paths in their services)
  dbInitiate: 'disbursements/initiate/', dbBulkInitiate: 'disbursements/bulk-initiate/', dbStatus: 'disbursements/status/', dbConfigDetail: 'disbursements/config/detail/', dbConfigSave: 'disbursements/config/save/', dbConfigTest: 'disbursements/config/test/', dbList: 'disbursements/list/', dbReviewResolve: 'disbursements/review/resolve/',
  dbSettings: 'disbursements/settings/', dbOptions: 'disbursements/options/', // batch 33
  // batch 39: loans / salary advances + payroll one-time lines
  lnPolicies: 'loans/policies/list/', lnPolicyCreate: 'loans/policies/create/', lnPolicyUpdate: 'loans/policies/update/',
  lnList: 'loans/list/', lnDetail: 'loans/detail/', lnSummary: 'loans/summary/', lnCreate: 'loans/create/', lnReview: 'loans/review/',
  lnCancel: 'loans/cancel/', lnDisburse: 'loans/disburse/', lnSkip: 'loans/skip/', lnPrepay: 'loans/prepay/', lnWaive: 'loans/waive/',
  adjCreate: 'payroll/adjustments/create/', adjList: 'payroll/adjustments/list/', adjCancel: 'payroll/adjustments/cancel/',
  // batch 40: bonus
  bnPlans: 'bonus/plans/list/', bnPlanCreate: 'bonus/plans/create/', bnPlanUpdate: 'bonus/plans/update/', bnPlanDetail: 'bonus/plans/detail/',
  bnMembers: 'bonus/members/list/', bnAssign: 'bonus/members/assign/', bnRemove: 'bonus/members/remove/',
  bnBalances: 'bonus/balances/', bnLedger: 'bonus/ledger/', bnAdjust: 'bonus/ledger/adjust/', bnStatPreview: 'bonus/statutory/preview/',
  bnPrepare: 'bonus/payouts/prepare/', bnPayouts: 'bonus/payouts/list/', bnPayoutDetail: 'bonus/payouts/detail/',
  bnReview: 'bonus/payouts/review/', bnCancel: 'bonus/payouts/cancel/', bnSummary: 'bonus/summary/',
  // batch 41: audit log
  auList: 'audit/list/', auDetail: 'audit/detail/', auHistory: 'audit/record-history/', auSummary: 'audit/summary/',
  auLogins: 'audit/logins/', auExport: 'audit/export/',
  // batch 34: platform support (tickets to the product team)
  spOptions: 'support/options/', spCreate: 'support/tickets/create/', spList: 'support/tickets/list/', spDetail: 'support/tickets/detail/',
  spReply: 'support/tickets/reply/', spClose: 'support/tickets/close/', spRate: 'support/tickets/rate/',
  wlList: 'worklog/list/', wlSummary: 'worklog/summary/', wlDetail: 'worklog/detail/', wlReview: 'worklog/review/', wlSettings: 'worklog/settings/', wlCatList: 'worklog/categories/list/', wlCatOptions: 'worklog/categories/options/', wlCatCreate: 'worklog/categories/create/', wlCatUpdate: 'worklog/categories/update/', wlCatDeactivate: 'worklog/categories/deactivate/',
  // reports: the page calls reportBase + key + '/'; listed here so the coverage tool sees them
  report_attendance: 'reports/attendance/', report_leave: 'reports/leave/', report_payroll: 'reports/payroll/', report_recruitment: 'reports/recruitment/', report_employees: 'reports/employees/', report_expenses: 'reports/expenses/', report_receivables: 'reports/receivables/', report_projects: 'reports/projects/', report_helpdesk: 'reports/helpdesk/', report_assets: 'reports/assets/', report_visitors: 'reports/visitors/', report_worklog: 'reports/worklog/', report_gatepass: 'reports/gatepass/',
  // batch 53: gap fixes + bulk tools
  empBulkTransfer: 'employees/bulk-transfer/', empManagerHandover: 'employees/manager-handover/',
  empBulkCreateLogins: 'employees/bulk-create-logins/', empBulkResendLogin: 'employees/bulk-resend-login/',
  empExport: 'employees/export/',
  teamBulkCreate: 'projects/team-allocation/bulk-create/',
  assetBulkAssign: 'assets/asset/bulk-assign/', assetBulkReturn: 'assets/asset/bulk-return/',
  engSurveyAdminDetail: 'engagement/surveys/admin-detail/',
  orgAssignUser: 'accounts/organization/assign-user/',
  // batch 54: plans, module lock, limits, trial, storage
  subMyAccess: 'subscriptions/my-access/', subMyPlan: 'subscriptions/my-plan/',
  subPlansCompare: 'subscriptions/plans/compare/', subHistory: 'subscriptions/history/',
  subRequestChange: 'subscriptions/request-change/',
  subStorageSummary: 'subscriptions/storage/summary/', subStorageBreakdown: 'subscriptions/storage/breakdown/',
  subStorageLargest: 'subscriptions/storage/largest-files/', subStorageHistory: 'subscriptions/storage/history/',
  // batch 55: billing (Razorpay, GST invoices, payments)
  billDetails: 'subscriptions/billing/details/', billQuote: 'subscriptions/billing/quote/',
  billCheckout: 'subscriptions/billing/checkout/', billPayInvoice: 'subscriptions/billing/pay-invoice/',
  billVerify: 'subscriptions/billing/verify/', billFailed: 'subscriptions/billing/failed/',
  billInvList: 'subscriptions/billing/invoices/list/', billInvDetail: 'subscriptions/billing/invoices/detail/',
  billInvPdf: 'subscriptions/billing/invoices/pdf/', billPayList: 'subscriptions/billing/payments/list/',
  billDowngradeCancel: 'subscriptions/billing/downgrade/cancel/', billCancel: 'subscriptions/billing/cancel/',
  billResume: 'subscriptions/billing/resume/',
  // batch 56: legal acceptance + data export
  pubLegal: 'subscriptions/public/legal/', legalAccept: 'subscriptions/legal/accept/', legalMy: 'subscriptions/legal/my/',
  dataExportReq: 'subscriptions/data-export/request/', dataExportList: 'subscriptions/data-export/list/',
  dataExportDl: 'subscriptions/data-export/download/',
  // batch 57: security settings, unlock, 2FA login
  secSettings: 'accounts/security/settings/', secUnlock: 'accounts/security/unlock/',
  // batch 57 / 61: my own sign-in security, Google sign-in, authenticator app, 2-step reset
  loginGoogle: 'accounts/login/google/',
  secMy: 'accounts/security/my/', secMyTwoFactor: 'accounts/security/my/two-factor/', secMyDeviceRevoke: 'accounts/security/my/devices/revoke/',
  secAppSetup: 'accounts/security/my/app-2fa/setup/', secAppConfirm: 'accounts/security/my/app-2fa/confirm/', secAppDisable: 'accounts/security/my/app-2fa/disable/',
  secRecoveryCodes: 'accounts/security/my/recovery-codes/', secGoogleUnlink: 'accounts/security/my/google/unlink/',
  secTwoFactorReset: 'accounts/security/two-factor/reset/',
  loginVerify2fa: 'accounts/login/verify-2fa/', loginResend2fa: 'accounts/login/resend-2fa/',
  // batch 59: manual attendance, storage cleanup request, delete export
  attManualSheet: 'attendance/manual/sheet/', attManualSave: 'attendance/manual/save/',
  attBulkPresent: 'attendance/bulk-mark-present/', attManualUndo: 'attendance/manual/undo/',
  storageReqCleanup: 'subscriptions/storage/request-cleanup/', dataExportDel: 'subscriptions/data-export/delete/',
  // batch 60: job openings, careers page
  recOpeningsList: 'recruitment/openings/list/', recOpeningsSave: 'recruitment/openings/save/',
  recOpeningsStatus: 'recruitment/openings/status/', recOpeningsLink: 'recruitment/openings/link/',
  recOpeningsDetail: 'recruitment/openings/detail/', recCareersSettings: 'recruitment/careers/settings/', recCareersSlugCheck: 'recruitment/careers/slug-check/', // batch 66b
  // batch 63: late summary, device file import, face index
  lateSummary: 'attendance/late-summary/', attImportInspect: 'attendance/import/inspect/', attImportPreview: 'attendance/import/preview/',
  attImportUndo: 'attendance/import/undo/', attImportProfiles: 'attendance/import/profiles/', attImportLinkIds: 'attendance/import/link-ids/',
  faceIndex: 'attendance/face-index/',
  // batch 62: interviews, bulk, export, org chart, approval flows
  interviewResult: 'recruitment/interviews/result/', applicantBulk: 'recruitment/applicant/bulk/',
  applicantExport: 'recruitment/applicant/export/', recSettings: 'recruitment/settings/',
  orgChart: 'employees/org-chart/', orgChartChildren: 'employees/org-chart/children/', orgChartCard: 'employees/org-chart/card/',
  reportingChain: 'employees/reporting-chain/', approvalFlows: 'approvals/flows/', approvalFlowPreview: 'approvals/flows/preview/',
} as const;
