import { post, postBlob } from '../core/http';
import { EP } from '../config/api';
import type { ReportData, ReportList } from '../models/reports';

/** Which reports this person may open (and which filters each one has for this organization). */
export const reportList = () => post<ReportList>(EP.reportList, {});
/** Run one report. `body` = the filters + page + page_size. */
export const reportRun = (key: string, body: Record<string, unknown>) => post<ReportData>(`${EP.reportBase}${key}/`, body);
/** Same filters, `format: 'xlsx'`: the Excel file with ALL rows. */
export const reportExcel = (key: string, body: Record<string, unknown>) => postBlob(`${EP.reportBase}${key}/`, { ...body, format: 'xlsx' }, `${key}_report.xlsx`);
