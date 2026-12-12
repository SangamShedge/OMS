import { EP } from '../config/api';
import { post } from '../core/http';
import type { ApiResult } from '../models/common';
import type { DistrictItem, PincodeHit, PincodeInfo, StateItem, TalukaItem } from '../models/location';

let statesCache: StateItem[] | null = null;
export const clearLocationCache = () => { statesCache = null; };

/** ~36 rows: fetched once per session. */
export async function states(): Promise<ApiResult<StateItem[]>> {
  if (statesCache) return { ok: true, status: 200, message: '', data: statesCache, errors: {}, raw: {} };
  const r = await post<StateItem[]>(EP.stateList, {});
  if (r.ok) statesCache = r.data ?? [];
  return r;
}

/** Only after a state is chosen. */
export const districts = (stateId: number) => post<DistrictItem[]>(EP.districtList, { state_id: stateId });

/** Only after a district is chosen. */
export const talukas = (districtId: number) => post<TalukaItem[]>(EP.talukaList, { district_id: districtId });

const pinCache = new Map<string, PincodeInfo>();
/** Auto-fill from a 6-digit pincode. Cached per session. */
export async function pincode(pin: string): Promise<ApiResult<PincodeInfo>> {
  const hit = pinCache.get(pin);
  if (hit) return { ok: true, status: 200, message: '', data: hit, errors: {}, raw: {} };
  const r = await post<PincodeInfo>(EP.pincodeLookup, { pincode: pin });
  if (r.ok && r.data) pinCache.set(pin, r.data);
  return r;
}

/** Type-ahead: 3+ digits (pincode prefix) or 3+ letters (area / village / taluka name). */
export const pincodeSearch = (search: string, limit = 8) => post<PincodeHit[]>(EP.pincodeSearch, { search, limit });
