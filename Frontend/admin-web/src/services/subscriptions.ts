import { EP } from '../config/api';
import { post, postBlob } from '../core/http';
import type { PlanAccess, PlanPaymentDue } from '../models/accounts';

export interface MyPlanModule {
  code: string;
  label?: string;
  name?: string;
  source?: 'PLAN' | 'ADDED' | 'REMOVED' | 'NOT_IN_PLAN' | string;
  enabled?: boolean;
}

export interface MyPlan {
  has_plan?: boolean;
  plan?: { id?: number; code?: string; name?: string } | null;
  status?: string | null;
  effective_status?: string | null;
  read_only?: boolean;
  trial_days_left?: number | null;
  trial_ends_on?: string | null;
  current_period_end?: string | null;
  period_end?: string | null;
  grace_ends_on?: string | null;
  employees?: { active: number; limit: number | null; room?: number | null; level?: string };
  active_employees?: number;
  employee_limit?: number | null;
  storage?: { mb?: number; quota_mb?: number | null; used_percent?: number | null; level?: string };
  storage_quota_mb?: number | null;
  modules?: MyPlanModule[];
  overrides?: { id: number; kind?: string; kind_label?: string; module_label?: string; value?: string | null; ends_on?: string | null }[];
  payment_due?: PlanPaymentDue | null;
  cancel_at_period_end?: boolean;
  scheduled_plan?: { id?: number; code?: string; name?: string; takes_effect_on?: string | null } | null;
}

export interface ComparePlan {
  id: number;
  code: string;
  name: string;
  description?: string;
  base_price?: string | number | null;
  price_per_employee?: string | number | null;
  billing_cycle?: string;
  employee_limit?: number | null;
  storage_quota_mb?: number | null;
  module_codes?: string[];
  modules?: { code: string; label?: string }[] | string[];
  is_current?: boolean;
}

export interface CompareResponse {
  current_plan_id?: number | null;
  core?: string;
  modules?: { code: string; label?: string }[];
  plans: ComparePlan[];
}

export interface SubHistoryRow {
  id?: number;
  event_type?: string;
  event_label?: string;
  message?: string;
  created_at?: string;
}

export interface StorageSummary {
  used_bytes?: number;
  used_display?: string;
  bytes?: number;
  mb?: number;
  quota_bytes?: number | null;
  quota_display?: string;
  quota_mb?: number | null;
  percent?: number | null;
  used_percent?: number | null;
  level?: 'OK' | 'WARNING' | 'FULL' | string;
}

export interface StorageBreakdownRow {
  category: string;
  label?: string;
  files: number;
  bytes: number;
  mb?: number;
  size?: string;
}

export interface StorageLargestFile {
  key?: string;
  id?: number;
  name?: string;
  filename?: string;
  category?: string;
  label?: string;
  bytes?: number;
  mb?: number;
  size?: string;
  last_modified?: string;
  uploaded_at?: string;
}

export interface StorageHistoryRow {
  month?: string;
  scanned_at?: string;
  date?: string;
  bytes?: number;
  mb?: number;
  size?: string;
  files?: number;
}

export interface RazorpayOrder {
  key_id: string;
  order_id: string;
  amount: number;
  currency: string;
  name?: string;
  description?: string;
  prefill?: Record<string, string>;
  notes?: Record<string, string>;
}

export const myAccess = () => post<PlanAccess>(EP.subMyAccess, {});
export const myPlan = () => post<MyPlan>(EP.subMyPlan, {});
export const plansCompare = () => post<CompareResponse | ComparePlan[]>(EP.subPlansCompare, {});
export const subHistory = () => post<SubHistoryRow[]>(EP.subHistory, {});
export const requestChange = (body: { plan_id?: number; modules?: string[]; employee_limit?: number; note?: string }) =>
  post(EP.subRequestChange, body);
export const storageSummary = () => post<StorageSummary>(EP.subStorageSummary, {});
export const storageBreakdown = () => post<StorageBreakdownRow[]>(EP.subStorageBreakdown, {});
export const storageLargestFiles = (category?: string) => post<StorageLargestFile[]>(EP.subStorageLargest, category ? { category } : {});
export const storageHistory = () => post<StorageHistoryRow[]>(EP.subStorageHistory, {});

// Batch 55: billing
export const billingDetails = (body: Record<string, unknown> = {}) => post<Record<string, unknown>>(EP.billDetails, body);
export const billingQuote = (plan_id: number) => post<Record<string, unknown>>(EP.billQuote, { plan_id });
export const billingCheckout = (plan_id: number) => post<Record<string, unknown>>(EP.billCheckout, { plan_id });
export const billingPayInvoice = (invoice_id: number) => post<Record<string, unknown>>(EP.billPayInvoice, { invoice_id });
export const billingVerify = (body: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) =>
  post(EP.billVerify, body);
export const billingFailed = (body: { razorpay_order_id: string; reason?: string }) => post(EP.billFailed, body);
export const billingInvoicesList = (status?: string) => post<Record<string, unknown>[]>(EP.billInvList, status ? { status } : {});
export const billingInvoiceDetail = (invoice_id: number) => post<Record<string, unknown>>(EP.billInvDetail, { invoice_id });
export const billingInvoicePdf = (invoice_id: number, fallback = `invoice_${invoice_id}.pdf`) => postBlob(EP.billInvPdf, { invoice_id }, fallback);
export const billingPaymentsList = () => post<Record<string, unknown>[]>(EP.billPayList, {});
export const billingDowngradeCancel = () => post(EP.billDowngradeCancel, {});
export const billingCancel = (reason?: string) => post(EP.billCancel, reason ? { reason } : {});
export const billingResume = () => post(EP.billResume, {});

// Batch 56: legal + data export
export const publicLegal = (kind?: string) => post<Record<string, unknown>>(EP.pubLegal, kind ? { kind } : {});
export const legalAccept = (kinds?: string[]) => post(EP.legalAccept, kinds ? { kinds } : {});
/** batch 62: documents I still have to accept, with their text. blocking = other APIs answer 428 until accepted. */
export interface LegalRow { kind: string; kind_label?: string; version?: string; title?: string; document_id?: number; change_summary?: string | null; url?: string | null; content?: string; effective_from?: string | null; required_from?: string | null; blocking?: boolean }
export const legalMy = () => post<{ to_accept: LegalRow[]; blocking: boolean }>(EP.legalMy, {});
export const dataExportRequest = () => post(EP.dataExportReq, {});
export const dataExportList = () => post<Record<string, unknown>[]>(EP.dataExportList, {});
export const dataExportDownload = (export_id: number) => postBlob(EP.dataExportDl, { export_id }, `company_data_${export_id}.zip`);
export const dataExportDelete = (export_id: number) => post(EP.dataExportDel, { export_id });

/** Loads Razorpay Checkout script once and opens the modal. */
export function openRazorpayCheckout(
  order: RazorpayOrder,
  onSuccess: (resp: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) => void,
  onFail: (reason: string) => void,
): Promise<boolean> {
  return new Promise((resolve) => {
    const start = () => {
      const Rzp = (window as unknown as { Razorpay?: new (opts: Record<string, unknown>) => { open: () => void; on: (ev: string, cb: (r: { error?: { description?: string } }) => void) => void } }).Razorpay;
      if (!Rzp) { resolve(false); return; }
      const rzp = new Rzp({
        key: order.key_id,
        order_id: order.order_id,
        amount: order.amount,
        currency: order.currency,
        name: order.name,
        description: order.description,
        prefill: order.prefill,
        notes: order.notes,
        handler: onSuccess,
      });
      rzp.on('payment.failed', (resp) => onFail(resp?.error?.description || 'Payment failed.'));
      rzp.open();
      resolve(true);
    };
    if ((window as unknown as { Razorpay?: unknown }).Razorpay) { start(); return; }
    const s = document.createElement('script');
    s.src = 'https://checkout.razorpay.com/v1/checkout.js';
    s.onload = start;
    s.onerror = () => resolve(false);
    document.body.appendChild(s);
  });
}
