import { EP } from '../config/api';
import { post } from '../core/http';
import { clean } from '../core/helpers';
import type { PlanBody, PlanResult, ReceiveResult, RemindLog, RemindSettings, RemindSwitch } from '../models/payments64';

/** Batch 64: payment plan, receive payment, automatic reminders (perm payment.manage). preview true saves nothing. */
export const paymentPlan = (b: PlanBody) => post<PlanResult>(EP.ppPlan, b as unknown as Record<string, unknown>);
export const receivePayment = (b: Record<string, unknown>) => post<ReceiveResult>(EP.ppReceive, b);
export const remindSwitch = (project: number, enabled?: boolean) =>
  post<RemindSwitch>(EP.ppRemindSwitch, enabled === undefined ? { project } : { project, enabled });
export const remindSettings = (f: Partial<RemindSettings> = {}) => post<RemindSettings>(EP.ppRemindSettings, f);
export const remindLog = (f: { project?: number; status?: string; trigger?: string; page?: number; page_size?: number } = {}) =>
  post<RemindLog[]>(EP.ppRemindLog, clean(f));
