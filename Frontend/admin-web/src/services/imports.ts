import { EP } from '../config/api';
import { post, postBlob, postForm } from '../core/http';
import type { Pager } from '../models/employees';
import type { ImportJob, ImportJobDetail, ImportKind } from '../models/imports';

export const importTemplate = (kind: ImportKind) => postBlob(EP.importTemplate, { kind }, `${kind.toLowerCase()}-template.xlsx`);
export const importPreview = (kind: ImportKind, file: File, create_logins = false) =>
  postForm<ImportJobDetail>(EP.importPreview, { kind, ...(kind === 'EMPLOYEES' && create_logins ? { create_logins: 'true' } : {}) }, [{ field: 'file', file }]);
export const importConfirm = (job_id: number) => post<ImportJob>(EP.importConfirm, { job_id });
export const importCancel = (job_id: number) => post<ImportJob>(EP.importCancel, { job_id });
export const importDetail = (job_id: number) => post<ImportJobDetail>(EP.importDetail, { job_id });
export const importUndo = (job_id: number) => post<ImportJob & { undo: import('../models/imports').ImportUndo }>(EP.importUndo, { job_id }); // batch 66: expenses
export const importResultFile = (job_id: number) => postBlob(EP.importResultFile, { job_id }, `import-${job_id}-result.xlsx`);
export async function importList(f: { kind?: string; status?: string; page?: number }) {
  const r = await post<ImportJob[]>(EP.importList, Object.fromEntries(Object.entries(f).filter(([, v]) => v)));
  return { ...r, data: r.ok ? { items: r.data ?? [], pagination: r.raw.pagination as Pager | undefined } : null };
}
