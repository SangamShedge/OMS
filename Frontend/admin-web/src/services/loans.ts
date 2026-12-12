import { EP } from '../config/api';
import { post } from '../core/http';
import { clean } from '../core/helpers';
import type { Adjustment, LoanDetail, LoanPolicy, LoanRow, LoanSummary } from '../models/loans';

export const policies = (f: { loan_type?: string } = {}) => post<LoanPolicy[]>(EP.lnPolicies, clean(f));
export const policyCreate = (b: Record<string, unknown>) => post<LoanPolicy>(EP.lnPolicyCreate, b);
export const policyUpdate = (policy_id: number, b: Record<string, unknown>) => post<LoanPolicy>(EP.lnPolicyUpdate, { policy_id, ...b });

export const list = (f: Record<string, unknown> = {}) => post<LoanRow[]>(EP.lnList, clean(f));
export const detail = (loan_id: number) => post<LoanDetail>(EP.lnDetail, { loan_id });
export const summary = () => post<LoanSummary>(EP.lnSummary, {});
export const create = (b: { employee_id: number; policy_id: number; amount: string; installments: number; reason: string }) => post<LoanRow>(EP.lnCreate, b);
export const review = (loan_id: number, approve: boolean, review_note: string, change: { amount?: string; installments?: number } = {}) =>
  post<LoanDetail>(EP.lnReview, { loan_id, approve, review_note, ...clean(change) });
export const cancel = (loan_id: number, note: string) => post(EP.lnCancel, { loan_id, note });
export const disburse = (b: { loan_id: number; paid_on: string; mode: string; reference: string; first_due_on?: string }) => post(EP.lnDisburse, clean(b));
export const skip = (loan_id: number, installment_id: number, note: string) => post(EP.lnSkip, { loan_id, installment_id, note });
export const prepay = (b: { loan_id: number; amount: string; paid_on: string; mode: string; reference: string; note: string }) => post(EP.lnPrepay, b);
export const waive = (loan_id: number, note: string) => post(EP.lnWaive, { loan_id, note });

export const adjList = (f: Record<string, unknown> = {}) => post<Adjustment[]>(EP.adjList, clean(f));
export const adjCreate = (b: Record<string, unknown>) => post<Adjustment>(EP.adjCreate, clean(b));
export const adjCancel = (adjustment_id: number) => post(EP.adjCancel, { adjustment_id });

export const PAY_MODES = [
  { value: 'BANK_TRANSFER', label: 'Bank transfer' }, { value: 'UPI', label: 'UPI' }, { value: 'CASH', label: 'Cash' }, { value: 'CHEQUE', label: 'Cheque' },
];
