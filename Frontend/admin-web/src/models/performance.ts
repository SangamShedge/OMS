export type Weights = { goals: number; tasks: number; punctuality: number; worklog: number };
export const WEIGHT_PARTS: { key: keyof Weights; label: string; hint: string }[] = [
  { key: 'goals', label: 'Goals', hint: 'How much of each goal was achieved.' },
  { key: 'tasks', label: 'Task ratings', hint: 'Average rating of finished tasks (needs "Rate finished tasks").' },
  { key: 'punctuality', label: 'Punctuality', hint: 'Worked days without late minutes.' },
  { key: 'worklog', label: 'Work diary', hint: 'Worked days with a work entry. Only when the work diary is used.' },
];
export type CycleStatus = 'DRAFT' | 'ACTIVE' | 'CLOSED';
export type ReviewStatus = 'PENDING_SELF' | 'PENDING_MANAGER' | 'PENDING_HR' | 'FINAL';
export const REVIEW_STATUS: Record<ReviewStatus, string> = { PENDING_SELF: 'Employee’s turn', PENDING_MANAGER: 'Manager’s turn', PENDING_HR: 'Waiting for HR', FINAL: 'Final' };
export interface PerfSettings { task_rating_enabled: boolean; default_weights: Weights }
export interface Cycle {
  id: number; name: string; period_start: string; period_end: string; self_review_due: string | null; manager_review_due: string | null;
  weights: Weights; status: CycleStatus; activated_at: string | null; closed_at: string | null; created_at: string;
  counts?: Record<ReviewStatus, number>;
}
export interface PerfPerson { id: number; employee_code: string; name: string; department: string | null }
export interface Goal { id: number; title: string; description: string; target: string; weight: number; progress: number; achievement: number | null; status: 'ACTIVE' | 'ACHIEVED' | 'DROPPED'; total_weight?: number }
export interface Review {
  id: number; cycle: { id: number; name: string; status: CycleStatus }; employee: PerfPerson; manager: PerfPerson | null;
  status: ReviewStatus; status_label: string; self_rating: number | null; manager_rating: number | null; final_rating: number | null; finalized_at: string | null;
  suggested_score?: string | null;
}
export interface ReviewDetail extends Review {
  self_comments: string; self_submitted_at: string | null; manager_comments: string; manager_submitted_at: string | null; hr_comments: string;
  goals: Goal[]; score_breakdown?: Record<keyof Weights, { weight: number; used: boolean; value: string | null; detail: string }> | null;
  can: { self_review: boolean; manager_review: boolean; finalize: boolean; edit_goals: boolean };
}
export interface PerfReport {
  cycle: Cycle; employees: number; by_status: Record<ReviewStatus, number>; final_rating_distribution: Record<string, number>;
  average_final_rating: string | null; average_suggested_score: string | null;
  by_department: { department: string; reviews: number; average_final_rating: string }[]; rows: Review[];
}
