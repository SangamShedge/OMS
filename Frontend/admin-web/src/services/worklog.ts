import { EP } from '../config/api';
import { clean } from '../core/helpers';
import { post, postBlob } from '../core/http';
import type { ReportData } from '../models/reports';

export type WorklogFilters = {
  from_date?: string; to_date?: string; status?: string; scope?: string;
  employee_id?: number; category_id?: number; project_id?: number;
  off_day_only?: boolean; search?: string;
};
export interface WorkCategory {
  id: number; name: string; code: string; description: string; is_active: boolean; entries?: number;
  requires_attachment: boolean; requires_location: boolean; requires_project: boolean;
}
export type CategoryFields = Omit<WorkCategory, 'id' | 'entries' | 'is_active'>;
export interface WorklogSettings {
  backdate_days: number; max_attachments: number; max_file_mb: number;
  allow_off_day_entries: boolean; project_head_can_approve: boolean;
}
export interface WorkEntry {
  /** batch 28: approval steps (1 or 2 levels) */
  approval?: import('../models/approvals').ApprovalBlock | null;
  id: number; title: string; description: string; work_date: string; status: string; status_display: string;
  employee: { name: string; employee_code: string; department?: string };
  category: { name: string } | null;
  project: { project_name: string } | null;
  task: { title: string } | null;
  start_time: string | null; end_time: string | null; hours: number; off_day: boolean;
  location: { address?: string; latitude: string; longitude: string } | null;
  attachments: { id: number; name: string; url: string }[];
  reviewed_by_name: string | null; review_comment: string;
  actions: { can_review: boolean };
  history?: { id: number; action: string; comment: string; by_name: string | null; at: string }[];
}
export const worklogList = (filters: WorklogFilters, page: number) =>
  post<WorkEntry[]>(EP.wlList, clean({ ...filters, page, page_size: 20 }));
export const worklogSummary = (filters: WorklogFilters) => post<ReportData>(EP.wlSummary, clean(filters));
export const worklogExport = (filters: WorklogFilters, summary: boolean) =>
  postBlob(summary ? EP.wlSummary : EP.wlList, clean({ ...filters, format: 'xlsx' }), summary ? 'worklog-summary.xlsx' : 'worklog-entries.xlsx');
export const worklogDetail = (entry_id: number) => post<WorkEntry>(EP.wlDetail, { entry_id });
export const worklogReview = (entry_ids: number[], action: 'APPROVE' | 'RETURN', comment: string) =>
  post<{ updated: number[]; skipped: { entry_id: number; reason: string }[] }>(EP.wlReview, { entry_ids, action, comment });
export const worklogSettings = (fields: Partial<WorklogSettings> = {}) => post<WorklogSettings>(EP.wlSettings, fields);
export const workCategories = () => post<WorkCategory[]>(EP.wlCatList, { include_inactive: true });
export const workCategoryOptions = () => post<{ categories: WorkCategory[] }>(EP.wlCatOptions, {});
export const createWorkCategory = (fields: CategoryFields) => post<WorkCategory>(EP.wlCatCreate, { ...fields });
export const updateWorkCategory = (category_id: number, fields: Partial<CategoryFields> & { is_active?: boolean }) =>
  post<WorkCategory>(EP.wlCatUpdate, { ...fields, category_id });
export const deactivateWorkCategory = (category_id: number) => post<WorkCategory>(EP.wlCatDeactivate, { category_id });
