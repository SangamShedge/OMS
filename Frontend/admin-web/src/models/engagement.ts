export type SurveyKind = 'POLL' | 'SURVEY';
export type SurveyStatus = 'DRAFT' | 'ACTIVE' | 'CLOSED';
export type QType = 'SINGLE' | 'MULTI' | 'YES_NO' | 'RATING' | 'TEXT';
export type Visibility = 'NEVER' | 'AFTER_SUBMIT' | 'AFTER_CLOSE';
export type Audience = 'ALL' | 'DEPARTMENTS' | 'BRANCHES';
export const QTYPES: { value: QType; label: string }[] = [
  { value: 'SINGLE', label: 'Choose one' }, { value: 'MULTI', label: 'Choose many' }, { value: 'YES_NO', label: 'Yes / No' }, { value: 'RATING', label: 'Rating (1 to 5 stars)' }, { value: 'TEXT', label: 'Written answer' },
];
export const VISIBILITY: { value: Visibility; label: string }[] = [
  { value: 'NEVER', label: 'Only HR sees results' }, { value: 'AFTER_SUBMIT', label: 'Employees see results after they answer' }, { value: 'AFTER_CLOSE', label: 'Employees see results after it closes' },
];
export interface Survey {
  id: number; kind: SurveyKind; title: string; description: string; status: SurveyStatus; is_anonymous: boolean; results_visibility: Visibility;
  closes_at: string | null; published_at: string | null; closed_at: string | null; question_count: number;
  audience_type: Audience; audience_ids: number[]; responses: number; created_at: string;
  questions?: { id: number; order: number; text: string; qtype: QType; options: string[]; required: boolean }[];
}
export interface QuestionResult {
  question_id: number; text: string; qtype: QType; answered: number;
  options?: { index: number; option: string; count: number; percent: number | string }[];
  average?: number | string | null; distribution?: { rating: number; count: number }[];
  texts?: { text: string; employee?: { name: string } | string | null }[];
}
export interface SurveyResults {
  survey_id: number; title: string; kind: SurveyKind; status: SurveyStatus; is_anonymous: boolean; responses: number; audience: number; response_rate: number | string;
  questions: QuestionResult[]; by_department: { department: string; responses: number }[]; respondents?: { employee: { name?: string } | string; submitted_at: string }[];
}
export interface EngSettings { recognition_enabled: boolean; recognition_monthly_limit: number; badges: { badge: string; label: string }[]; updated_at?: string }
export interface Recog {
  id: number; giver: { id: number; name: string; employee_code: string; department: string | null; photo: string | null }; receiver: { id: number; name: string; employee_code: string; department: string | null; photo: string | null };
  badge: string; badge_label: string; message: string; is_public: boolean; likes: number; is_hidden: boolean; hidden_reason: string | null; created_at: string;
}
export interface RecogReport {
  top_received: { employee: { name: string; employee_code?: string }; count: number }[]; top_given: { employee: { name: string; employee_code?: string }; count: number }[];
  badges: { badge: string; label: string; count: number }[]; total: number; by_department: { department: string; received: number }[]; from: string; to: string;
}
