import { EP } from '../config/api';
import { post, postBlob, postForm } from '../core/http';
import type { Pager } from '../models/employees';
import type {
  AttendanceImportJob, DateOrder, FaceIndexState, ImportProfile, ImportShape, InspectResult, LateSummary, MatchBy,
} from '../models/attendance63';

/** Batch 63: late summary, attendance file import (any device), face index. */
export const lateSummary = (employee_id: number, reference?: string) =>
  post<LateSummary>(EP.lateSummary, { employee_id, ...(reference ? { reference } : {}) });

export const importInspect = (file: File) => postForm<InspectResult>(EP.attImportInspect, {}, [{ field: 'file', file }]);
export interface PreviewOpts {
  profile_id?: number | null; shape?: ImportShape; mapping?: Record<string, string>; date_order?: DateOrder; match_by?: MatchBy;
  overwrite?: boolean; reason?: string; save_profile_name?: string;
}
export const importPreview = (file: File, o: PreviewOpts) => postForm<AttendanceImportJob>(EP.attImportPreview, {
  profile_id: o.profile_id ?? undefined, shape: o.shape, mapping: o.mapping ? JSON.stringify(o.mapping) : undefined,
  date_order: o.date_order, match_by: o.match_by, overwrite: o.overwrite ? 'true' : undefined,
  reason: o.overwrite ? o.reason : undefined, save_profile_name: o.save_profile_name || undefined,
}, [{ field: 'file', file }]);
export const importUndo = (job_id: number) => post<{ undone: number; skipped: unknown[] }>(EP.attImportUndo, { job_id });
export const profilesList = () => post<ImportProfile[]>(EP.attImportProfiles, {});
export const profileDelete = (id: number) => post<ImportProfile[]>(EP.attImportProfiles, { action: 'delete', id });
export const linkIds = (links: { device_id: string; employee_id: number }[]) =>
  post<{ done: unknown[]; errors: unknown[] }>(EP.attImportLinkIds, { links });

export const faceIndex = () => post<FaceIndexState>(EP.faceIndex, {});
export const faceIndexBuild = (only_missing = false) => post<FaceIndexState>(EP.faceIndex, { action: 'build', only_missing });

export const registerTemplate = () => postBlob(EP.importTemplate, { kind: 'ATTENDANCE' }, 'attendance-register-template.xlsx');
export const jobDetail = (job_id: number) => post<AttendanceImportJob>(EP.importDetail, { job_id });
export const jobConfirm = (job_id: number) => post<AttendanceImportJob>(EP.importConfirm, { job_id });
export const jobCancel = (job_id: number) => post<AttendanceImportJob>(EP.importCancel, { job_id });
export const jobResultFile = (job_id: number) => postBlob(EP.importResultFile, { job_id }, `attendance-import-${job_id}-result.xlsx`);
export async function jobList(page: number, status?: string) {
  const r = await post<AttendanceImportJob[]>(EP.importList, { kind: 'ATTENDANCE', page, ...(status ? { status } : {}) });
  return { ...r, data: r.ok ? { items: r.data ?? [], pagination: r.raw.pagination as Pager | undefined } : null };
}
