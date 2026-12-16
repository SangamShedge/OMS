import { EP } from '../config/api';
import { post, postBlob } from '../core/http';
import { clean } from '../core/helpers';
import type { EngSettings, Recog, RecogReport, Survey, SurveyResults } from '../models/engagement';
import type { Pager } from '../models/employees';

/** engagement app (batch 49), admin side: polls, surveys, recognition. */
export const settingsGet = () => post<EngSettings>(EP.engSettings, {});
export const settingsSave = (f: { recognition_enabled: boolean; recognition_monthly_limit: number }) => post<EngSettings>(EP.engSettings, f);
export async function surveyList(f: { kind?: string; status?: string; page?: number; page_size?: number }) {
  const r = await post<Survey[]>(EP.engSurveyList, clean(f));
  return { ...r, data: r.ok ? { items: r.data ?? [], pagination: r.raw.pagination as Pager | undefined } : null };
}
export const surveySave = (f: Record<string, unknown>) => post<Survey>(EP.engSurveySave, f);
export const surveyPublish = (survey_id: number) => post<Survey>(EP.engSurveyPublish, { survey_id });
export const surveyClose = (survey_id: number) => post<Survey>(EP.engSurveyClose, { survey_id });
export const surveyDelete = (survey_id: number) => post(EP.engSurveyDelete, { survey_id });
export const surveyResults = (survey_id: number) => post<SurveyResults>(EP.engSurveyResults, { survey_id, format: 'json' });
export const surveyResultsFile = (survey_id: number) => postBlob(EP.engSurveyResults, { survey_id, format: 'xlsx' }, `survey_${survey_id}.xlsx`);
export async function recognitionList(f: { employee_id?: number; badge?: string; hidden?: boolean; page?: number }) {
  const r = await post<Recog[]>(EP.engRecList, clean(f));
  return { ...r, data: r.ok ? { items: r.data ?? [], pagination: r.raw.pagination as Pager | undefined } : null };
}
export const recognitionHide = (recognition_id: number, hidden: boolean, reason?: string) => post<Recog>(EP.engRecHide, { recognition_id, hidden, ...(reason ? { reason } : {}) });
export const recognitionReport = (month?: string) => post<RecogReport>(EP.engRecReport, clean({ month }));
