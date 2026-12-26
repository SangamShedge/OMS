import { EP } from '../config/api';
import { post, postBlob, postForm } from '../core/http';
import { clean } from '../core/helpers';
import type { ApiResult } from '../models/common';
import type { Asset, AssetCategory, AssetDetail, AssetDocument, AssetSummary, MyAsset } from '../models/assets';

/** assets app: one function per endpoint. */

export const categoryList = (include_inactive = false) => post<AssetCategory[]>(EP.asCatList, include_inactive ? { include_inactive: true } : {});
export const categoryCreate = (name: string, description?: string) => post<AssetCategory>(EP.asCatCreate, clean({ name, description }));
export const categoryUpdate = (category_id: number, f: Record<string, unknown>) => post<AssetCategory>(EP.asCatUpdate, { category_id, ...f });
export const categoryDeactivate = (category_id: number) => post(EP.asCatDeactivate, { category_id });

export interface AssetPage { items: Asset[]; summary: AssetSummary }
/** The register: the list plus the tile numbers. */
export async function assetList(f: Record<string, unknown> = {}): Promise<ApiResult<AssetPage>> {
  const r = await post<Asset[]>(EP.asList, clean(f));
  return { ...r, data: r.ok ? { items: r.data ?? [], summary: (r.raw.summary as AssetSummary | undefined) ?? { total: 0, by_status: {} } } : null };
}
export const assetDetail = (asset_id: number) => post<AssetDetail>(EP.asDetail, { asset_id });
/** Optional text fields are sent as given ('' clears nothing on create); update sends only what changed. */
export const assetCreate = (f: Record<string, unknown>) => post<AssetDetail>(EP.asCreate, clean(f));
export const assetUpdate = (asset_id: number, f: Record<string, unknown>) => post<AssetDetail>(EP.asUpdate, { asset_id, ...f });
export const assetAssign = (f: { asset_id: number; employee_id: number; assigned_on?: string; condition?: string; note?: string }) => post<AssetDetail>(EP.asAssign, clean(f));
export const assetReturn = (f: { asset_id: number; returned_on?: string; condition?: string; note?: string; status_after?: string }) => post<AssetDetail>(EP.asReturn, clean(f));
export const assetDeactivate = (asset_id: number) => post(EP.asDeactivate, { asset_id });
/** Assets issued to the logged-in employee (any employee). */
export const myAssets = () => post<MyAsset[]>(EP.asMy, {});

/** Excel of the asset register: the same filters as the list plus format "xlsx". */
export const assetExcel = (f: Record<string, unknown> = {}) => postBlob(EP.asList, { ...clean(f), format: 'xlsx' }, 'asset_register.xlsx');

// batch 64: asset documents
export const docUpload = (f: { asset_id: number; title?: string; doc_type: string; expiry_date?: string; notes?: string }, file: File) =>
  postForm<AssetDocument>(EP.asDocUpload, clean(f), [{ field: 'file', file }]);
export const docList = (f: { asset_id?: number; expiring_within_days?: number } = {}) => post<AssetDocument[]>(EP.asDocList, clean(f));
export const docDelete = (document_id: number) => post(EP.asDocDelete, { document_id });
