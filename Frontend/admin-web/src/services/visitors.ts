import { EP } from '../config/api';
import { post, postForm, postBlob } from '../core/http';
import { clean } from '../core/helpers';
import type { Lookup, MyVisit, Visit } from '../models/visitors';

/** visitors app: one function per endpoint. create / update take an optional photo (then multipart). */

export function visitCreate(f: Record<string, unknown>, photo?: File | null) {
  const body = clean(f);
  return photo ? postForm<Visit>(EP.vsCreate, body, [{ field: 'photo', file: photo }]) : post<Visit>(EP.vsCreate, body);
}
/** Dates default to today on the server; inside_only without dates = everyone still inside, whatever the day. */
export const visitList = (f: Record<string, unknown> = {}) => post<Visit[]>(EP.vsList, clean(f));
export const visitDetail = (visit_id: number) => post<Visit>(EP.vsDetail, { visit_id });
/** Send host_id / branch_id = null to clear them. A new photo goes in a second, multipart call so the JSON fields can carry nulls. */
export async function visitUpdate(visit_id: number, f: Record<string, unknown>, photo?: File | null, remove_photo = false) {
  const r = await post<Visit>(EP.vsUpdate, { visit_id, ...f, ...(remove_photo ? { remove_photo: true } : {}) });
  if (!r.ok || !photo) return r;
  return postForm<Visit>(EP.vsUpdate, { visit_id }, [{ field: 'photo', file: photo }]);
}
export const visitCheckOut = (visit_id: number, check_out_at?: string) => post<Visit>(EP.vsCheckOut, clean({ visit_id, check_out_at }));
export const visitDeactivate = (visit_id: number) => post(EP.vsDeactivate, { visit_id });
export const visitLookup = (visitor_mobile: string) => post<Lookup>(EP.vsLookup, { visitor_mobile });
export const myVisitors = (f: { from_date?: string; to_date?: string } = {}) => post<MyVisit[]>(EP.vsMy, clean(f));

/** Excel of the visitor log: the same filters as the list plus format "xlsx". */
export const visitExcel = (f: Record<string, unknown> = {}) => postBlob(EP.vsList, { ...clean(f), format: 'xlsx' }, 'visitor_log.xlsx');
