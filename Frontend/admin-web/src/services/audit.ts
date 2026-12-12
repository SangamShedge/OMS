import { EP } from '../config/api';
import { post, postBlob } from '../core/http';
import { clean } from '../core/helpers';
import type { AuditDetail, AuditRow, AuditSummary } from '../models/audit';

export const list = (f: Record<string, unknown> = {}) => post<AuditRow[]>(EP.auList, clean(f));
export const detail = (log_id: number) => post<AuditDetail>(EP.auDetail, { log_id });
export const history = (object_type: string, object_id: number | string) =>
  post<{ object_type: string; object_id: string; entries: (AuditRow & { changes?: AuditDetail['changes'] })[] }>(EP.auHistory, { object_type, object_id });
export const summary = (date_from?: string, date_to?: string) => post<AuditSummary>(EP.auSummary, clean({ date_from, date_to }));
export const logins = (f: Record<string, unknown> = {}) => post<AuditRow[]>(EP.auLogins, clean(f));
export const exportCsv = (f: Record<string, unknown>) => postBlob(EP.auExport, clean(f), 'audit-log.csv');
