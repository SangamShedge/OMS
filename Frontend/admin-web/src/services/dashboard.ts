import { post } from '../core/http';
import { EP } from '../config/api';
import type { DashboardData } from '../models/dashboard';

/** The whole dashboard in ONE call. The server decides which widgets this user may see (see `available_widgets`). */
export const dashboard = (month?: string) => post<DashboardData>(EP.dashboard, month ? { month } : {});
