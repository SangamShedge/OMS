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
export const applicantStatus = (applicant_id: number, status: string, note?: string) =>
  post<ApplicantDetail>(EP.applicantStatus, clean({ applicant_id, status, note }));
export const applicantVerification = (applicant_id: number, body: Record<string, unknown>) =>
  post<ApplicantDetail>(EP.applicantVerification, { applicant_id, ...body });
export const applicantOnboarding = (applicant_id: number, body: Record<string, unknown>) =>
  post<ApplicantDetail>(EP.applicantOnboarding, { applicant_id, ...body });
export const applicantConvert = (applicant_id: number, create_user?: boolean) =>
  post<ApplicantDetail>(EP.applicantConvert, clean({ applicant_id, create_user }));
export const offerLetter = (applicant_id: number, offer_id?: number) => postBlob(EP.offerLetterDownload, clean({ applicant_id, offer_id }));
