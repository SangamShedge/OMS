import { encodeId } from '../../core/idcode';
import type { Notification } from '../../models/communications';

/**
 * Where a notification takes you. Edit THIS file to change a redirect.
 * `anyOf` = permission codes of which the user needs one (empty = anybody), so nobody is sent to a page that would refuse them.
 * `focus` in the address makes the target page open that row (corrections, leave, reimbursements, tasks, announcements).
 * The id in the address is encoded (never the raw database id).
 */
export interface Target { path: string; anyOf: string[] }

export function targetOf(n: Pick<Notification, 'reference_type' | 'reference_id' | 'event_code'>): Target | null {
  const id = n.reference_id;
  if (!n.reference_type || id == null) return null;
  const f = `?focus=${encodeId(id)}`;
  switch (n.reference_type) {
    case 'work_entry': return { path: `/worklog${f}`, anyOf: [] };
    case 'attendance_correction': return { path: `/attendance/corrections${f}`, anyOf: ['attendance.view_all', 'attendance.view_team', 'attendance.approve_correction'] };
    case 'leave_application': return { path: `/leave/applications${f}`, anyOf: ['leave.view_all', 'leave.view_team', 'leave.approve'] };
    case 'reimbursement': return { path: `/expenses/reimbursements${f}`, anyOf: ['reimbursement.review', 'reimbursement.pay'] };
    case 'organization': case 'organization_status_request': return { path: '/organization#status', anyOf: [] }; // batch 50: owner's company status
    case 'import_job': return { path: `/imports?job=${id}`, anyOf: [] }; // batch 51
    case 'task': return { path: `/projects/tasks${f}`, anyOf: [] };
    case 'project': return { path: `/projects/${encodeId(id)}`, anyOf: ['project.manage', 'payment.manage'] };
    case 'applicant': return { path: `/recruitment/applicants/${encodeId(id)}`, anyOf: ['applicant.view'] };
    case 'announcement': return { path: `/announcements${f}`, anyOf: [] };
    case 'payroll_record': return { path: '/payroll/runs', anyOf: ['payroll.view_all', 'payroll.generate', 'payroll.finalize'] };
    case 'employee_shift_assignment':
    case 'employee_shift_assignment_bulk':
    case 'employee_shift_assignment_pattern': return { path: '/shift-assignments', anyOf: ['settings.manage'] };
    case 'ticket': return { path: `/helpdesk/tickets/${encodeId(id)}`, anyOf: [] };
    case 'asset': return { path: '/my-assets', anyOf: [] };
    case 'visit': return { path: '/my-visitors', anyOf: [] };
    case 'loan': return { path: `/payroll/loans/${encodeId(id)}`, anyOf: ['loan.view_all', 'loan.approve', 'loan.approve_final', 'loan.manage'] };
    case 'bonus_payout': return { path: `/payroll/bonus/payouts/${encodeId(id)}`, anyOf: ['bonus.view_all', 'bonus.approve', 'bonus.approve_final', 'bonus.manage'] };
    case 'exit': return { path: `/exits/${encodeId(id)}`, anyOf: ['exit.approve', 'exit.approve_final', 'exit.manage', 'fnf.manage', 'fnf.approve'] };
    case 'employee': return { path: `/employees/${encodeId(id)}`, anyOf: [] };
    case 'approval_request': return { path: '/approvals', anyOf: [] };
    case 'gate_pass': return { path: '/gatepass', anyOf: [] };
    case 'shift_swap': return { path: '/attendance/shift-swaps', anyOf: [] };
    case 'comp_off_request': return { path: '/leave/comp-off', anyOf: [] };
    case 'optional_holiday': return { path: '/leave/optional-holidays', anyOf: [] };
    case 'tax_proof': return { path: '/tax', anyOf: ['tax.manage', 'tax.review_proofs'] };
    default: return null;
  }
}
