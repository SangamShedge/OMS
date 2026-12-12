/** Income tax on salary (backend batch 30). tax_year = starting year (2026 = 2026-27). */
export type Regime = 'OLD' | 'NEW';
export type WindowState = 'OPEN' | 'NOT_OPEN' | 'CLOSED';
export interface TaxWindow { start: string | null; end: string | null; state: WindowState }
export interface TaxWindows { regime: TaxWindow; declaration: TaxWindow; proof: TaxWindow }

export interface TaxSettings {
  tds_mode: 'MANUAL' | 'AUTO';
  regime_window_start: string | null; regime_window_end: string | null;
  declaration_window_start: string | null; declaration_window_end: string | null;
  proof_window_start: string | null; proof_window_end: string | null;
  windows?: TaxWindows; updated_at?: string | null;
}

export interface DeclarationRow {
  id: number; employee: { id: number; employee_code: string; name: string };
  tax_year: string; regime: Regime; status: 'DRAFT' | 'SUBMITTED'; submitted_at: string | null;
  items: number; pending_proofs: number; updated_at: string;
}

export type ProofStatus = 'NOT_SUBMITTED' | 'PENDING' | 'APPROVED' | 'REJECTED';
export interface DeclarationItem {
  id: number; section: string; section_label: string; description: string; declared_amount: string;
  is_senior_citizen: boolean; proof_status: ProofStatus; proof_amount: string | null; proof_url: string | null;
  proof_submitted_at: string | null; approved_amount: string | null; reviewed_by_name: string | null;
  reviewed_at: string | null; review_note: string | null;
}

export interface Declaration {
  id: number | null; tax_year: string; tax_year_start: number;
  employee: { id: number; employee_code: string; name: string; pan: string | null };
  windows: TaxWindows; regime_locked: boolean; regime: Regime; regime_chosen_at: string | null;
  status: 'DRAFT' | 'SUBMITTED'; submitted_at: string | null; metro_city: boolean; landlord_name: string; landlord_pan: string;
  prev_employer_name: string; prev_taxable_salary: string; prev_tds: string; prev_professional_tax: string; prev_pf: string;
  items: DeclarationItem[]; proof_counts: Record<ProofStatus, number>;
  tds_mode?: 'MANUAL' | 'AUTO'; sections?: { code: string; label: string }[];
}

export interface ChapterRow { section: string; label: string; declared: string; considered: string; limit: string | null; allowed: string; note: string }
export interface SlabRow { [k: string]: string | number | null }
export interface Worksheet {
  tax_year: string; regime: Regime; basis: string;
  employee: { id: number; employee_code: string; name: string; pan: string | null; age: number | null };
  income: { paid_months: number; salary_paid: string; current_month: string | null; projected_months: number; projected_monthly: string;
    projected: string; previous_employer: string; previous_employer_name: string; gross_salary: string };
  exemptions: { hra: string; hra_working: { explanation?: string } | null };
  deductions: { standard_deduction: string; professional_tax: string; chapter: ChapterRow[]; chapter_total: string; home_loan_interest: string };
  taxable_income: string;
  tax: { slab_tax: string; slabs: SlabRow[]; nil_band_upto: string | null; rebate: string; tax_after_rebate: string; surcharge_rate: string;
    surcharge: string; surcharge_marginal_relief: string; cess_rate: string; cess: string; total_tax: string };
  tds: { deducted_so_far: string; previous_employer_tds: string; remaining: string; excess_deducted: string; months_left: number;
    this_month: string | null; monthly_estimate: string };
}
export interface RegimeComparison {
  tax_year: string; selected_regime: Regime; recommended_regime: Regime | null; saving_with_recommended: string | null;
  old: Worksheet | null; new: Worksheet | null; errors: Record<string, string> | null;
}

export interface Form138Row { employee_code: string; name: string; pan: string; regime: string; month: string; paid_on: string; amount_paid: string; tds: string; note: string }
export interface Form138Annual {
  employee_code: string; name?: string; pan?: string; regime?: string; gross_salary?: string; hra_exempt?: string; standard_deduction?: string;
  professional_tax?: string; chapter_deductions?: string; home_loan_interest?: string; taxable_income?: string; tax?: string;
  tds_this_employer?: string; tds_previous_employer?: string; shortfall?: string; excess?: string; error?: string;
}
export interface Form138 { title: string; filters: Record<string, string>; rows: Form138Row[]; totals: { amount_paid: string; tds: string }; annual_salary_details: Form138Annual[] }
