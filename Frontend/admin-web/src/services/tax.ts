import { EP } from '../config/api';
import { post, postBlob } from '../core/http';
import { clean } from '../core/helpers';
import type { Declaration, DeclarationItem, DeclarationRow, Form138, Regime, RegimeComparison, TaxSettings } from '../models/tax';

/** tax app (batch 30): admin side. tax_year = starting year, e.g. 2026 for 2026-27. */
export const taxSettings = (f: Partial<TaxSettings> = {}) => post<TaxSettings>(EP.taxSettings, f);
export interface DeclFilters { tax_year?: number; status?: string; regime?: string; proof_status?: string; search?: string }
export const declarationList = (f: DeclFilters, page: number, page_size = 25) =>
  post<DeclarationRow[]>(EP.taxDeclList, clean({ ...f, page, page_size }));
export const declarationDetail = (employee_id: number, tax_year?: number) =>
  post<Declaration>(EP.taxDeclDetail, clean({ employee_id, tax_year }));
export const proofReview = (item_id: number, approve: boolean, approved_amount: string, review_note: string) =>
  post<DeclarationItem>(EP.taxProofReview, clean({ item_id, approve, approved_amount: approve ? approved_amount : undefined, review_note }));
export const regimeSet = (employee_id: number, tax_year: number, regime: Regime, locked: boolean | null) =>
  post<Declaration>(EP.taxRegimeSet, { employee_id, tax_year, regime, locked });
export const worksheet = (employee_id: number, tax_year?: number) => post<RegimeComparison>(EP.taxWorksheet, clean({ employee_id, tax_year }));
export const statement = (employee_id: number, tax_year?: number) =>
  postBlob(EP.taxStatement, clean({ employee_id, tax_year }), `tax_statement_${tax_year ?? ''}.pdf`);
export const form138 = (tax_year: number, quarter: number) => post<Form138>(EP.taxForm138, { tax_year, quarter, format: 'json' });
export const form138Excel = (tax_year: number, quarter: number) =>
  postBlob(EP.taxForm138, { tax_year, quarter, format: 'xlsx' }, `form138_${tax_year}_Q${quarter}.xlsx`);

/** Current tax year (April start) and a few around it for pickers. */
export const currentTaxYear = (d = new Date()) => (d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1);
export const taxYearOptions = () => {
  const y = currentTaxYear();
  return [y + 1, y, y - 1, y - 2].map((v) => ({ value: String(v), label: `${v}-${String((v + 1) % 100).padStart(2, '0')}` }));
};
export const regimeLabel = (r: string | null | undefined) => (r === 'OLD' ? 'Old regime' : 'New regime');
