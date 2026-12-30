import type { CtcBreakup } from './payroll';

/** recruitment app. One applicant row moves through three stages. */
export type Stage = 'APPLICANT' | 'VERIFICATION' | 'ONBOARDING' | 'COMPLETED' | 'CLOSED';
export type AStatus = 'PENDING' | 'SHORTLISTED' | 'SELECTED' | 'REJECTED' | 'WITHDRAWN';
export const STAGES: Stage[] = ['APPLICANT', 'VERIFICATION', 'ONBOARDING', 'COMPLETED', 'CLOSED'];
export const STATUSES: AStatus[] = ['PENDING', 'SHORTLISTED', 'SELECTED', 'REJECTED', 'WITHDRAWN'];
export const SOURCES = ['JOB_PORTAL', 'REFERRAL', 'WEBSITE', 'WALK_IN', 'CAMPUS', 'AGENCY', 'SOCIAL', 'OTHER'];
export const DOC_TYPES = ['RESUME', 'ID_PROOF', 'ADDRESS_PROOF', 'EDUCATION', 'EXPERIENCE', 'PAYSLIP', 'PHOTO', 'OFFER_LETTER', 'OTHER'];

export interface Ref { id: number; name: string }
export interface EmpRef { id: number; employee_code: string; full_name: string }

export interface ApplicantRow {
  id: number; applicant_code: string; full_name: string; email: string; mobile: string;
  designation: Ref | null; position_title: string | null; department: Ref | null; branch: Ref | null;
  source: string; applied_on: string; total_experience_years: string | null; expected_ctc: string | null;
  stage: Stage; status: AStatus; assigned_to: EmpRef | null; joining_date: string | null; employee: number | null; created_at: string;
  /** batch 60 */
  job_opening?: { id: number; title: string } | null;
  applied_via_link?: boolean;
  referrer?: { id: number; employee_code: string; name: string } | null;
  /** batch 62 */
  next_interview?: { id: number; round_name: string; scheduled_at: string | null } | null;
  rounds_done?: number | null; rounds_total?: number | null;
  last_result?: { round_name: string; result: InterviewResult } | null;
}
export interface ApplicantSummary { total: number; by_stage: Partial<Record<Stage, number>>; by_status: Partial<Record<AStatus, number>> }

export interface Education { degree: string; institution?: string; year?: number | string | null; score?: string }
export interface Experience { company: string; designation?: string; from_date?: string | null; to_date?: string | null; ctc?: string | null; reason_for_leaving?: string }

export interface Applicant extends ApplicantRow {
  first_name: string; middle_name: string | null; last_name: string; alternate_mobile: string | null; date_of_birth: string | null; gender: string | null;
  address: string | null; city: string | null; district?: string | null; taluka?: string | null; state: Ref | null; pincode: string | null; referred_by: EmpRef | null;
  current_company: string | null; current_designation: string | null; current_ctc: string | null; notice_period_days: number | null; skills: string | null;
  education: Education[]; experience: Experience[]; remarks: string | null;
  reports_to: EmpRef | null; access_role: Ref | null; onboarding_data: Record<string, string>; converted_at: string | null; updated_at: string;
  /** batch 60: online application answers */
  answers?: Record<string, { question: string; answer: string }> | null;
  /** batch 66: LinkedIn or portfolio link; when they agreed to the privacy notice on the public form */
  linkedin_url?: string | null; consent_at?: string | null;
}
export interface ApplicantDoc { id: number; document_type: string; title: string; file: string; created_at: string }
export type InterviewResult = 'SCHEDULED' | 'PASSED' | 'FAILED' | 'ON_HOLD' | 'NO_SHOW' | 'CANCELLED';
export interface Interview {
  id: number; round_name: string; scheduled_at: string | null; mode: 'IN_PERSON' | 'PHONE' | 'VIDEO' | null;
  interviewer: EmpRef | null; result: InterviewResult; rating: number | null; feedback: string | null; updated_at: string;
  /** batch 46 scorecard */
  scores?: { criterion: string; rating: number; comment?: string }[] | null; recommendation?: Recommendation | null; scorecard_submitted_at?: string | null;
  /** batch 62 */
  meeting_link?: string | null; location?: string | null; instructions?: string | null; duration_minutes?: number | null;
}
/** batch 62: what to do after an interview result. Only a suggestion; nothing changes until HR clicks. */
export interface NextStep { action: 'SCHEDULE_NEXT' | 'SELECT' | 'REJECT' | 'RESCHEDULE' | null; round_name?: string | null; message: string }
export interface RoundsInfo { rounds: { name: string; status: string; interview_id: number | null }[]; done: number; total: number; next_round: string | null }
export interface LoginConflict { email?: string | null; mobile?: string | null; login_email_from?: string | null; message: string }
export type OfferStatus = 'DRAFT' | 'SENT' | 'ACCEPTED' | 'DECLINED' | 'REVOKED' | 'SUPERSEDED';
export interface Offer {
  id: number; version: number; status: OfferStatus; designation: Ref | null; department: Ref | null; branch: Ref | null;
  joining_date: string; salary_structure: Ref | null; annual_ctc: string | null; monthly_gross: string | null; breakup: CtcBreakup | null;
  probation_months: number | null; notice_period_days: number | null; valid_until: string | null; notes: string | null;
  created_at: string; sent_at: string | null; responded_at: string | null; responded_via: 'HR' | 'CANDIDATE' | null; response_note: string | null;
  email_count: number; last_emailed_at: string | null;
}
export type CheckStatus = 'PENDING' | 'DONE' | 'REJECTED' | 'WAIVED';
export interface Check { key: string; label: string; status: CheckStatus; is_system: boolean; note: string | null; updated_at: string | null }
export interface HistoryItem {
  id: number; action: string; from_stage: string | null; to_stage: string | null; from_status: string | null; to_status: string | null;
  note: string | null; changed_by: { id: number; name: string } | null; created_at: string;
}
export interface ApplicantDetail {
  applicant: Applicant; documents: ApplicantDoc[]; interviews: Interview[]; current_offer: Offer | null; offers: Offer[];
  verification_checks: Check[]; onboarding_checks: Check[]; history: HistoryItem[];
  employee: { id: number; employee_code: string } | null; primary_action: string; allowed_actions: string[];
  salary_assignment?: { id: number; effective_from: string; annual_ctc: string | null; monthly_gross: string | null; salary_structure_id: number };
  user_account?: { user_id: number; username: string; email: string } | null;
  /** batch 62 */
  rounds?: RoundsInfo | null;
  login_conflict?: LoginConflict | null;
}

export type Recommendation = 'STRONG_YES' | 'YES' | 'MAYBE' | 'NO' | 'STRONG_NO';
export const RECOMMENDATIONS: { value: Recommendation; label: string }[] = [
  { value: 'STRONG_YES', label: 'Strong yes' }, { value: 'YES', label: 'Yes' }, { value: 'MAYBE', label: 'Maybe' }, { value: 'NO', label: 'No' }, { value: 'STRONG_NO', label: 'Strong no' },
];
export interface Criterion { id: number; name: string; description: string; sort: number; is_active: boolean }
export type RewardStatus = 'WAITING' | 'DUE' | 'APPROVED' | 'PAID' | 'REJECTED' | 'CANCELLED';
export interface Reward {
  id: number; status: RewardStatus; status_label: string; amount: string; eligible_on: string | null;
  referrer: { id: number; employee_code: string; name: string } | null; referred_employee: { id: number; employee_code: string; name: string } | null;
  applicant: { id: number; applicant_code: string; name: string }; adjustment_id: number | null; note: string | null; reviewed_by_name: string | null; reviewed_at: string | null; created_at: string;
}
export interface ReferralSettings { enabled: boolean; reward_amount: string; eligible_after_days: number }
