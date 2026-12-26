import { EP } from '../config/api';
import { post, postForm, postBlob } from '../core/http';
import type { UploadPart } from '../core/http';
import { clean } from '../core/helpers';
import type { ApplicantDetail, ApplicantRow, ApplicantSummary } from '../models/recruitment';

/** recruitment app (admin side). The candidate's own accept / decline page is built by the backend. */

export async function applicantList(f: Record<string, unknown> = {}) {
  const r = await post<ApplicantRow[]>(EP.applicantList, clean(f));
  return { ...r, summary: (r.raw.summary ?? null) as ApplicantSummary | null };
}
export const applicantDetail = (applicant_id: number) => post<ApplicantDetail>(EP.applicantDetail, { applicant_id });

export interface ApplicantFiles { resume?: File | null; documents?: { file: File; type: string }[] }
function parts(f: ApplicantFiles): { fields: Record<string, unknown>; files: UploadPart[] } {
  const files: UploadPart[] = [];
  if (f.resume) files.push({ field: 'resume', file: f.resume });
  const docs = f.documents ?? [];
  docs.forEach((d) => files.push({ field: 'documents', file: d.file }));
  return { fields: docs.length ? { document_types: docs.map((d) => d.type) } : {}, files };
}
/** Lists / objects go as JSON strings when the request is multipart. */
const jsonify = (o: Record<string, unknown>) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v !== null && typeof v === 'object' && !(v instanceof File) ? JSON.stringify(v) : v]));

export function applicantCreate(fields: Record<string, unknown>, files: ApplicantFiles = {}) {
  const p = parts(files);
  if (!p.files.length) return post<ApplicantDetail>(EP.applicantCreate, clean(fields));
  return postForm<ApplicantDetail>(EP.applicantCreate, { ...jsonify(clean(fields)), ...p.fields }, p.files);
}
export function applicantUpdate(applicant_id: number, fields: Record<string, unknown>, files: ApplicantFiles = {}) {
  const p = parts(files);
  if (!p.files.length) return post<ApplicantDetail>(EP.applicantUpdate, { applicant_id, ...fields });
  return postForm<ApplicantDetail>(EP.applicantUpdate, { applicant_id, ...jsonify(fields), ...p.fields }, p.files);
}
export const applicantStatus = (applicant_id: number, status: string, note?: string, send_email?: boolean) =>
  post<ApplicantDetail>(EP.applicantStatus, clean({ applicant_id, status, note, send_email }));
export const applicantVerification = (applicant_id: number, body: Record<string, unknown>) =>
  post<ApplicantDetail>(EP.applicantVerification, { applicant_id, ...body });
export const applicantOnboarding = (applicant_id: number, body: Record<string, unknown>) =>
  post<ApplicantDetail>(EP.applicantOnboarding, { applicant_id, ...body });
export const applicantConvert = (applicant_id: number, create_user?: boolean, extra: { work_email?: string; login_email_source?: 'PERSONAL' | 'WORK' } = {}) =>
  post<ApplicantDetail>(EP.applicantConvert, clean({ applicant_id, create_user, ...extra }));
export const offerLetter = (applicant_id: number, offer_id?: number) => postBlob(EP.offerLetterDownload, clean({ applicant_id, offer_id }));

// ---------------------------------------------------------------- batch 46: joining link, scorecards, referral rewards
import type { Criterion, Reward, ReferralSettings } from '../models/recruitment';
import type { Pager } from '../models/employees';
export const preboardingSend = (applicant_id: number) => post<{ applicant_id: number; link: string; sent_at: string | null; submitted_at: string | null }>(EP.preboardingSend, { applicant_id });
export const criteriaList = (include_inactive = false) => post<Criterion[]>(EP.criteriaList, include_inactive ? { include_inactive: true } : {});
export const criteriaSave = (f: { criterion_id?: number; name: string; description?: string; sort?: number; is_active?: boolean }) => post<Criterion>(EP.criteriaSave, f);
export const scorecardSubmit = (f: { interview_id: number; scores: { criterion: string; rating: number; comment?: string }[]; recommendation: string; result?: string; feedback?: string }) => post<unknown>(EP.scorecardSubmit, f);
export const referralSettings = () => post<ReferralSettings>(EP.referralSettings, {});
export const referralSettingsSave = (f: { enabled: boolean; reward_amount: number | string; eligible_after_days: number }) => post<ReferralSettings>(EP.referralSettings, f);
export async function referralList(f: { status?: string; page?: number }) {
  const r = await post<Reward[]>(EP.referralList, f.status || f.page ? Object.fromEntries(Object.entries(f).filter(([, v]) => v)) : {});
  return { ...r, data: r.ok ? { items: r.data ?? [], pagination: r.raw.pagination as Pager | undefined } : null };
}
export const referralReview = (reward_id: number, approve: boolean, amount?: string, note?: string) => post<Reward>(EP.referralReview, { reward_id, approve, ...(amount ? { amount } : {}), ...(note ? { note } : {}) });

// ---------------------------------------------------------------- batch 62: interview results, bulk actions, export, settings
import type { Interview, NextStep, RoundsInfo } from '../models/recruitment';
export const interviewResult = (interview_id: number, result: string, feedback?: string) =>
  post<{ interview: Interview; next_step: NextStep | null; rounds: RoundsInfo | null }>(EP.interviewResult, clean({ interview_id, result, feedback }));
export type BulkAction = 'SHORTLIST' | 'REJECT' | 'SCHEDULE' | 'EMAIL';
export interface BulkAnswer {
  action: BulkAction;
  done: { applicant_id: number; applicant_code: string; scheduled_at?: string | null }[];
  skipped: { applicant_id: number; reason: string; data?: Record<string, unknown> }[];
}
export const applicantBulk = (applicant_ids: number[], action: BulkAction, body: Record<string, unknown> = {}) =>
  post<BulkAnswer>(EP.applicantBulk, { applicant_ids, action, ...body });
export const applicantExport = (f: Record<string, unknown>) => postBlob(EP.applicantExport, clean(f), 'applicants.xlsx');
export interface RecruitmentSettings { always_email_rejected: boolean }
export const recruitmentSettings = () => post<RecruitmentSettings>(EP.recSettings, {});
export const recruitmentSettingsSave = (always_email_rejected: boolean) => post<RecruitmentSettings>(EP.recSettings, { always_email_rejected });
