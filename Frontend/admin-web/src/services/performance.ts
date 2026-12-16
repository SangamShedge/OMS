import { EP } from '../config/api';
import { post } from '../core/http';
import { clean } from '../core/helpers';
import type { Cycle, Goal, PerfReport, PerfSettings, Review, ReviewDetail, Weights } from '../models/performance';
import type { Pager } from '../models/employees';

/** performance app (batch 47), admin side. Employee-side endpoints (my/reviews, reviews/self) are not used here. */
export const settingsGet = () => post<PerfSettings>(EP.perfSettings, {});
export const settingsSave = (f: { task_rating_enabled?: boolean; default_weights?: Weights }) => post<PerfSettings>(EP.perfSettings, f);
export const cycleList = () => post<Cycle[]>(EP.perfCycleList, {});
export const cycleSave = (f: { cycle_id?: number; name?: string; period_start?: string; period_end?: string; self_review_due?: string | null; manager_review_due?: string | null; weights?: Weights }) => post<Cycle>(EP.perfCycleSave, f);
export const cycleActivate = (cycle_id: number, employee_ids?: number[]) => post<Cycle>(EP.perfCycleActivate, { cycle_id, ...(employee_ids?.length ? { employee_ids } : {}) });
export const cycleClose = (cycle_id: number) => post<Cycle>(EP.perfCycleClose, { cycle_id });
export async function reviewList(f: { cycle_id?: number; status?: string; employee_id?: number; page?: number }) {
  const r = await post<Review[]>(EP.perfReviewList, clean(f));
  return { ...r, data: r.ok ? { items: r.data ?? [], pagination: r.raw.pagination as Pager | undefined } : null };
}
export const reviewDetail = (review_id: number) => post<ReviewDetail>(EP.perfReviewDetail, { review_id });
export const reviewTeam = (cycle_id?: number) => post<Review[]>(EP.perfReviewTeam, clean({ cycle_id }));
export const managerReview = (f: { review_id: number; rating: number; comments: string; goals?: { goal_id: number; achievement: number }[] }) => post<ReviewDetail>(EP.perfReviewManager, f);
export const finalize = (review_id: number, comments: string, final_rating?: number) => post<ReviewDetail>(EP.perfFinalize, { review_id, comments, ...(final_rating ? { final_rating } : {}) });
export const sendBack = (review_id: number, to: 'SELF' | 'MANAGER', note: string) => post<ReviewDetail>(EP.perfSendBack, { review_id, to, note });
export const goalSave = (f: { goal_id?: number; review_id?: number; title?: string; description?: string; target?: string; weight?: number; progress?: number; achievement?: number | null; status?: string }) => post<Goal>(EP.perfGoalSave, f);
export const goalDelete = (goal_id: number) => post(EP.perfGoalDelete, { goal_id });
export const report = (cycle_id: number) => post<PerfReport>(EP.perfReport, { cycle_id });
