/** Display labels and colours for backend codes. */
import type { Tone } from '../components/ui';

export const TICKET_STATUS: { id: string; label: string; tone: Tone }[] = [
  { id: 'OPEN', label: 'Open', tone: 'grey' },
  { id: 'IN_PROGRESS', label: 'In Progress', tone: 'blue' },
  { id: 'WAITING_ON_CUSTOMER', label: 'Waiting On Customer', tone: 'amber' },
  { id: 'RESOLVED', label: 'Resolved', tone: 'green' },
  { id: 'CLOSED', label: 'Closed', tone: 'violet' },
];
export const PRIORITIES: { id: string; label: string; tone: Tone }[] = [
  { id: 'URGENT', label: 'Urgent', tone: 'red' },
  { id: 'HIGH', label: 'High', tone: 'amber' },
  { id: 'NORMAL', label: 'Normal', tone: 'blue' },
  { id: 'LOW', label: 'Low', tone: 'grey' },
];
export const CATEGORIES: { id: string; label: string }[] = [
  { id: 'BUG', label: 'Something Is Not Working' },
  { id: 'ACCESS', label: 'Access / Login' },
  { id: 'COMPANY_SETTINGS', label: 'Company Settings' },
  { id: 'BILLING', label: 'Billing / Subscription' },
  { id: 'DATA_CORRECTION', label: 'Data Correction' },
  { id: 'STORAGE', label: 'Storage / File Clean-up' },
  { id: 'FEATURE_REQUEST', label: 'Feature Request' },
  { id: 'OTHER', label: 'Other' },
];
export const statusOf = (id: string) => TICKET_STATUS.find((s) => s.id === id) ?? { id, label: id, tone: 'grey' as Tone };
export const priorityOf = (id: string) => PRIORITIES.find((s) => s.id === id) ?? { id, label: id, tone: 'grey' as Tone };
export const categoryOf = (id: string) => CATEGORIES.find((s) => s.id === id)?.label ?? id;

export const COMPONENTS: { id: string; label: string }[] = [
  { id: 'PF_EMPLOYEE', label: 'PF – Employee' },
  { id: 'PF_EMPLOYER', label: 'PF – Employer' },
  { id: 'EPS', label: 'EPS Pension' },
  { id: 'EDLI', label: 'EDLI' },
  { id: 'PF_ADMIN', label: 'PF Admin Charges' },
  { id: 'ESI_EMPLOYEE', label: 'ESI – Employee' },
  { id: 'ESI_EMPLOYER', label: 'ESI – Employer' },
  { id: 'PT', label: 'Professional Tax' },
  { id: 'TDS', label: 'TDS' },
  { id: 'LWF_EMPLOYEE', label: 'LWF – Employee' },
  { id: 'LWF_EMPLOYER', label: 'LWF – Employer' },
];
export const CALC_BASES: { id: string; label: string }[] = [
  { id: 'BASIC', label: 'Basic' },
  { id: 'BASIC_DA', label: 'Basic + DA' },
  { id: 'PF_ELIGIBLE', label: 'PF Eligible Earnings' },
  { id: 'ESI_ELIGIBLE', label: 'ESI Eligible Earnings' },
  { id: 'GROSS', label: 'Gross Earnings' },
];
export const SLAB_TYPES: { id: string; label: string; stateWise: boolean }[] = [
  { id: 'PT', label: 'Professional Tax', stateWise: true },
  { id: 'LWF', label: 'Labour Welfare Fund', stateWise: true },
  { id: 'TDS_NEW_REGIME', label: 'TDS – New Regime', stateWise: false },
  { id: 'TDS_OLD_REGIME', label: 'TDS – Old Regime', stateWise: false },
];
export const FREQUENCIES: { id: string; label: string }[] = [
  { id: 'MONTHLY', label: 'Monthly' },
  { id: 'HALF_YEARLY', label: 'Half Yearly' },
  { id: 'ANNUAL', label: 'Annual' },
];
export const labelOf = (list: { id: string; label: string }[], id?: string | null) => list.find((x) => x.id === id)?.label ?? id ?? '–';

/** Deduction limit keys used by the tax engine (tax/engine.py). */
export const DEDUCTION_KEYS: { id: string; label: string; hint: string }[] = [
  { id: 'SEC_123', label: 'Section 123', hint: 'Old 80C' },
  { id: 'SEC_124', label: 'Section 124', hint: 'Old 80CCD(1B)' },
  { id: 'SEC_126_SELF', label: 'Section 126 – Self / Family', hint: 'Old 80D' },
  { id: 'SEC_126_SELF_SENIOR', label: 'Section 126 – Self (Senior)', hint: 'Old 80D, 60+' },
  { id: 'SEC_126_PARENTS', label: 'Section 126 – Parents', hint: 'Old 80D' },
  { id: 'SEC_126_PARENTS_SENIOR', label: 'Section 126 – Parents (Senior)', hint: 'Old 80D, 60+' },
  { id: 'HOME_LOAN_INTEREST', label: 'Home Loan Interest', hint: 'Self-occupied' },
];

// ---------------------------------------------------------------- company status (batch 50)
export const ORG_STATUS: { id: 'ACTIVE' | 'SUSPENDED' | 'CLOSED'; label: string; tone: Tone }[] = [
  { id: 'ACTIVE', label: 'Active', tone: 'green' },
  { id: 'SUSPENDED', label: 'Suspended', tone: 'amber' },
  { id: 'CLOSED', label: 'Closed', tone: 'red' },
];
export const orgStatusOf = (id?: string | null) => ORG_STATUS.find((s) => s.id === (id || 'ACTIVE')) ?? { id, label: id ?? '', tone: 'grey' as Tone };
export const REQUEST_STATUS: Record<string, Tone> = { PENDING: 'amber', APPROVED: 'green', REJECTED: 'red', CANCELLED: 'grey' };
export const REQUEST_TYPE: Record<string, { label: string; tone: Tone }> = {
  DEACTIVATE: { label: 'Deactivate', tone: 'amber' }, CLOSE: { label: 'Close', tone: 'red' }, REACTIVATE: { label: 'Reactivate', tone: 'green' },
};
/** Company letters: code_prefix when the backend sends it, else read from a new-style code (QS261023). */
export const orgLetters = (o: { code_prefix?: string | null; organization_code?: string | null }) =>
  o.code_prefix || (/^([A-Z]{2,4})\d{6}$/.exec(o.organization_code ?? '')?.[1] ?? null);
export const GENDERS = [{ id: '', label: 'Everyone' }, { id: 'MALE', label: 'Men' }, { id: 'FEMALE', label: 'Women' }];
