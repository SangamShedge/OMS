import { EP } from '../config/api';
import { post } from '../core/http';

export type PaymentSource = 'SALARY' | 'EXPENSE' | 'RECURRING_EXPENSE' | 'REIMBURSEMENT' | 'SETTLEMENT' | 'LOAN';
export type PaymentRail = 'BANK_TRANSFER' | 'UPI';
export interface PayoutRequest {
  source_type: PaymentSource;
  source_id: number;
  payment_mode: PaymentRail;
  amount: string;
}
export interface Payout {
  payout_id: string;
  source_type: PaymentSource;
  created_at: string | null;
  updated_at: string | null;
  source_id: number;
  amount: string;
  payment_mode: PaymentRail;
  provider: 'RAZORPAYX' | 'CASHFREE';
  sandbox: boolean;
  /** batch 28: AWAITING_APPROVAL = held for a second person (maker-checker); CANCELLED = rejected or withdrawn */
  status: 'RESERVED' | 'PENDING' | 'UNKNOWN' | 'SUCCEEDED' | 'FAILED' | 'REVIEW_REQUIRED' | 'AWAITING_APPROVAL' | 'CANCELLED';
  provider_reference: string;
  approval?: import('../models/approvals').ApprovalBlock | null;
}
export type BulkResult = Payout | { source_id: number; status_code: number; error: unknown };

export const initiate = (request: PayoutRequest, key: string) =>
  post<Payout>(EP.dbInitiate, { ...request }, { 'Idempotency-Key': key });
export const bulkInitiate = (items: (PayoutRequest & { idempotency_key: string })[]) =>
  post<{ items: BulkResult[] }>(EP.dbBulkInitiate, { items });
export const payoutStatus = (payoutId: string) =>
  post<Payout>(EP.dbStatus, { payout_id: payoutId });

export type PayoutProvider = Payout['provider'];
export interface PayoutConfiguration {
  provider: PayoutProvider;
  sandbox: boolean;
  api_key: string;
  api_secret: string;
  webhook_secret: string;
  account_number: string;
  connection_test_beneficiary_id?: string;
}

export interface SavedPayoutConfiguration {
  provider: PayoutProvider;
  sandbox: boolean;
  webhook_path: string;
}

export type PayoutConfigurationDetail = { organization_id: number } & (
  | { configured: false }
  | ({ configured: true } & SavedPayoutConfiguration)
);

export const configurationDetail = () =>
  post<PayoutConfigurationDetail>(EP.dbConfigDetail);

export const saveConfiguration = (configuration: PayoutConfiguration) =>
  post<SavedPayoutConfiguration>(EP.dbConfigSave, { ...configuration });
export const testConfiguration = () =>
  post<{ provider: PayoutProvider }>(EP.dbConfigTest);

export const PAYOUT_SOURCE_PERMISSIONS: Record<PaymentSource, string> = {
  SALARY: 'payroll.finalize',
  EXPENSE: 'expense.manage',
  RECURRING_EXPENSE: 'expense.manage',
  REIMBURSEMENT: 'reimbursement.pay',
  SETTLEMENT: 'fnf.approve',
  LOAN: 'loan.manage',
};

export interface PayoutHistoryRow extends Payout {
  requested_by: { id: number; name: string } | null;
}

export interface PayoutHistoryFilters {
  source_type?: PaymentSource;
  status?: Payout['status'];
  sandbox?: boolean;
  from_date?: string;
  to_date?: string;
  page: number;
  page_size: number;
}

export const listPayouts = (filters: PayoutHistoryFilters) =>
  post<{ items: PayoutHistoryRow[]; pagination: { page: number; page_size: number; total: number; total_pages: number } }>(
    EP.dbList, { ...filters },
  );

export type ReviewOutcome = 'SUCCEEDED' | 'FAILED';

export const resolvePayoutReview = (request: {
  payout_id: string; outcome: ReviewOutcome; reason: string; reference?: string;
}) => post<Payout & { erp_change: string }>(EP.dbReviewResolve, { ...request });

// ---- batch 33: direct pay is switched per payment type; manual pay is always available ----
export interface DirectPaySettings {
  salary: boolean; reimbursement: boolean; expense: boolean; recurring_expense: boolean; settlement: boolean; loan?: boolean;
  provider_configured?: boolean; provider_verified?: boolean; updated_at?: string | null;
}
export const directPaySettings = (f: Partial<DirectPaySettings> = {}) => post<DirectPaySettings>(EP.dbSettings, f);

export interface PaySourceOption {
  source_type: PaymentSource; label: string; manual: boolean; enabled: boolean; direct_pay: boolean;
  reason: string | null; modes: PaymentRail[]; needs_checker: boolean; can_pay: boolean;
}
export interface PayOptions {
  provider: { configured: boolean; provider: PayoutProvider | null; sandbox: boolean; verified: boolean; live_allowed: boolean };
  sources: PaySourceOption[];
}
export const payOptions = () => post<PayOptions>(EP.dbOptions, {});
