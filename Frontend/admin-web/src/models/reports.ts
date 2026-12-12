import type { ApiChartData } from './dashboard';

/** reports/list/ : one entry per report this person may open. */
export interface ReportFilter { key: string; type: string; default?: string; options?: (string | { value: string; label: string })[]; note?: string }
export interface ReportMeta { key: string; title: string; group: string; url: string; formats: string[]; filters: ReportFilter[] }
export interface ReportList { reports: ReportMeta[]; organization_features: { has_branches: boolean; has_departments: boolean; has_designations: boolean; payslip_mode: string } }

export type ColumnType = 'text' | 'number' | 'money' | 'date' | 'time' | 'bool';
export interface ReportColumn { key: string; label: string; type: ColumnType }
/** One report page of data. Columns change with the organization, so the table is always built from `columns`. */
export interface ReportData {
  report: string; title: string; filters: Record<string, unknown>;
  columns: ReportColumn[]; rows: Record<string, unknown>[]; totals?: Record<string, number | string | null>;
  chart?: ApiChartData | null; summary?: Record<string, unknown>;
  pagination: { page: number; page_size: number; total_rows: number; total_pages: number };
  runs?: { id: number; label?: string; period_start?: string; period_end?: string; status?: string; [k: string]: unknown }[];
  payslip_mode?: string;
}
