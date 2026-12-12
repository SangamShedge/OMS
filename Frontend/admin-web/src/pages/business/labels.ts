import { addDays, format } from 'date-fns';
/** Small text helpers shared by the business pages. */
export const pretty = (s: string | null | undefined) => (s ? s.replace(/_/g, ' ').toLowerCase().replace(/^\w/, (c) => c.toUpperCase()) : '—');
export const opts = (list: readonly string[]) => list.map((v) => ({ value: v, label: pretty(v) }));
export const today = () => format(new Date(), 'yyyy-MM-dd');
export const inDays = (n: number) => format(addDays(new Date(), n), 'yyyy-MM-dd');
export const overdue = (due: string | null, done: boolean) => !!due && !done && due < today();
/** Amount typed as text -> API text with 2 decimals; '' stays ''. */
export const money = (v: string) => (v.trim() === '' ? '' : Number(v).toFixed(2));
