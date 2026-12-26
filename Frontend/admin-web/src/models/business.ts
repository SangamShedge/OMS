/** Shapes returned by clients / vendors / projects / expenses / payments. Fields the screens do not read are left out. */
export interface Doc { id: number; title: string; file: string; description?: string | null; created_at?: string }

export interface Client {
  id: number; client_code: string; client_name: string; company_name: string | null; mobile: string | null; email: string | null; gst_number: string | null;
  address: string | null; state: string | null; district: string | null; taluka: string | null; pincode: string | null; notes: string | null;
  documents?: Doc[]; is_active: boolean; created_at: string;
  /** batch 64: the company itself, used for in-house projects */ is_self?: boolean;
}
export interface VendorPayoutBeneficiary {
  bank_transfer_configured: boolean;
  bank_account_last_four: string;
  upi_configured: boolean;
}
export interface Vendor {
  payout_beneficiary?: VendorPayoutBeneficiary;
  bank_account_holder_name?: string | null;
  bank_account_number?: string | null;
  bank_ifsc?: string | null;
  upi_id?: string | null;
  id: number; vendor_code: string; vendor_name: string; company_name: string | null; email: string | null; phone: string | null; address_line?: string | null;
  state: string | null; district: string | null; taluka: string | null; pincode: string | null; tax_number: string | null; notes?: string | null; is_active: boolean; created_at: string;
}

export const PRIORITIES = ['low', 'medium', 'high', 'urgent'] as const;
export const PROJECT_STATUSES = ['new', 'in_progress', 'testing', 'completed', 'on_hold', 'cancelled'] as const;
export interface ProjectHead { allocation_id: number; employee_id: number; employee_code: string; name: string; project_role: string }
export interface Project {
  id: number; project_name: string; client: number; client_name: string; project_type: string | null; description?: string | null;
  start_date: string | null; end_date: string | null; deadline: string | null; priority: string; status: string; total_cost: string; live_url: string | null;
  documents?: Doc[]; project_head?: ProjectHead | null; is_active: boolean; created_at: string;
}
export interface Allocation {
  id: number; project_id: number; project_name: string; employee_code: string; employee_name: string; employee_designation?: string | null;
  project_role: string; allocation_percentage: string; start_date: string | null; end_date: string | null; is_project_head: boolean; is_active: boolean; notes: string | null;
  employee_id?: number;
}
export interface TeamMember { id: number; employee_code: string; employee_name: string; project_role: string; allocation_percentage: string; start_date: string | null; end_date: string | null; is_project_head: boolean; is_active: boolean; notes: string | null }
export const TASK_STATUSES = ['TODO', 'IN_PROGRESS', 'IN_REVIEW', 'DONE'] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];
export interface TaskPerson { id: number; employee_code: string; name: string; designation?: string | null }
export interface Task {
  id: number; project_id: number; project_name: string; title: string; description?: string | null; status: TaskStatus; priority: string;
  assigned_to_details: TaskPerson | null; due_date: string | null; estimated_hours: string | null; actual_hours: string | null; completed_at: string | null; created_at: string;
  /** batch 47 */
  rating?: number | null; on_time?: boolean | null; rating_comment?: string | null; rated_at?: string | null;
}

export const EXPENSE_TYPES = ['food', 'travel', 'utilities', 'rent', 'software', 'cloud', 'equipment', 'office', 'maintenance', 'telephone', 'marketing', 'professional_services', 'other'] as const;
export const RECURRING_TYPES = ['electricity', 'rent', 'cloud', 'internet', 'software', 'telephone', 'other'] as const;
export const PAY_METHODS = ['cash', 'bank_transfer', 'upi', 'card', 'cheque', 'other'] as const;
export interface Expense {
  id: number; expense_number: string; title: string; description: string | null; expense_type: string; expense_type_display: string; amount: string;
  expense_date: string; due_date: string | null; vendor: number | null; vendor_name: string | null; project: number | null; project_name: string | null;
  payment_status: 'paid' | 'unpaid'; payment_date: string | null; payment_method: string | null; reference_number: string | null; notes: string | null; documents?: Doc[]; is_active: boolean;
}
export interface Entry {
  id: number; recurring_expense: number; year: number; month: number; amount: string | null; due_date: string | null; payment_status: 'paid' | 'unpaid';
  payment_date: string | null; payment_method: string | null; reference_number: string | null; notes: string | null; documents?: Doc[];
  /** batch 62: made by the nightly job; amount_needed = the amount is still blank */
  auto_created?: boolean; amount_needed?: boolean;
}
export interface Recurring {
  id: number; title: string; description: string | null; expense_type: string; expense_type_display: string; vendor: number | null; vendor_name: string | null;
  project: number | null; project_name: string | null; frequency: 'monthly' | 'bimonthly' | 'quarterly' | 'half_yearly' | 'yearly' | 'one_time'; frequency_display: string; start_date: string; end_date: string | null;
  is_active: boolean; notes: string | null; entries?: Entry[];
  /** batch 62: autopilot */
  default_amount?: string | null; amount_varies?: boolean; due_day?: number | null; remind_days_before?: number | null;
  auto_create_entries?: boolean; auto_debit?: boolean; auto_debit_method?: string | null;
  next_due?: { year: number; month: number; due_date: string } | null;
}
export type ReimbStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'PAID' | 'CANCELLED';
export interface Reimb {
  /** batch 28: approval steps (1 or 2 levels) */
  approval?: import('./approvals').ApprovalBlock | null;
  id: number; reimbursement_number: string; title: string; description?: string | null; expense_type: string; expense_type_display: string; amount: string; expense_date: string;
  employee: number; employee_code: string; employee_name: string; project: number | null; project_name: string | null; payee_upi_id: string | null; payee_name: string | null; upi_link: string | null;
  status: ReimbStatus; payment_date: string | null; payment_method: string | null; payment_method_display?: string | null; payment_reference: string | null;
  reviewed_by_details?: { name?: string } | null; reviewed_at?: string | null; review_notes?: string | null; rejection_reason?: string | null; paid_by_details?: { name?: string } | null;
  documents?: Doc[]; created_at: string;
}

export const TX_METHODS = ['CASH', 'BANK_TRANSFER', 'UPI', 'CHEQUE', 'CARD', 'ONLINE', 'OTHER'] as const;
export interface Tx {
  id: number; amount: string; payment_method: string; transaction_date: string; reference_number: string | null; utr_number: string | null; bank_name: string | null;
  cheque_number: string | null; cheque_date: string | null; gateway_transaction_id: string | null; status: string; notes: string | null; created_at: string;
}
export interface ProjectPayment {
  id: number; project: number; project_name: string; project_total_cost?: string; payment_type: 'ADVANCE' | 'INSTALLMENT'; installment_number: number | null; title: string | null;
  amount: string; paid_amount: string; outstanding_amount: string; due_date: string | null; paid_date: string | null; status: string; notes: string | null;
  transactions: Tx[]; documents: Doc[]; is_active: boolean;
}
export interface ProjectLedger { project: { id: number; project_name: string; total_cost: string }; payments: ProjectPayment[] }
