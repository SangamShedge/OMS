/** Types for the assets app (read from backend/app/assets/serializers.py and admin.txt / employee.txt). */

export const ASSET_STATUSES = ['AVAILABLE', 'ASSIGNED', 'IN_REPAIR', 'RETIRED', 'LOST'] as const;
export type AssetStatus = (typeof ASSET_STATUSES)[number];
/** Statuses an admin can set by hand (ASSIGNED only through assign / return). */
export const EDITABLE_ASSET_STATUSES = ['AVAILABLE', 'IN_REPAIR', 'RETIRED', 'LOST'] as const;
export const CONDITIONS = ['NEW', 'GOOD', 'FAIR', 'DAMAGED'] as const;
export type Condition = (typeof CONDITIONS)[number];

export interface AssetCategory { id: number; name: string; description: string | null; asset_count: number; is_active: boolean }
export interface Holder { id: number; employee_code: string; full_name: string }
export interface Asset {
  id: number; asset_code: string; name: string; category: { id: number; name: string } | null; brand: string | null; model_number: string | null;
  serial_number: string | null; branch: { id: number; name: string } | null; status: AssetStatus; current_holder: Holder | null; warranty_until: string | null; created_at: string;
  purchase_date?: string | null; purchase_cost?: string | null; notes?: string | null; updated_at?: string;
}
export interface Assignment {
  id: number; asset: { id: number; asset_code: string; name: string }; employee: Holder; assigned_on: string; condition_on_issue: Condition | null; issue_note: string | null;
  returned_on: string | null; condition_on_return: Condition | null; return_note: string | null;
  assigned_by: { id: number; name: string } | null; returned_by: { id: number; name: string } | null; created_at: string;
}
export type AssetDocType = 'INVOICE' | 'WARRANTY' | 'INSURANCE' | 'MANUAL' | 'OTHER';
/** batch 64 */
export interface AssetDocument {
  id: number; asset_id: number; title: string; doc_type: AssetDocType; doc_type_label?: string; file: string | null;
  expiry_date: string | null; expiry_status: 'VALID' | 'EXPIRING_SOON' | 'EXPIRED' | null; days_left: number | null;
  notes: string; uploaded_by: string | null; created_at: string; asset_code?: string; asset_name?: string;
}
export interface AssetDetail { asset: Asset; assignments: Assignment[]; documents?: AssetDocument[] }
export interface AssetSummary { total: number; by_status: Partial<Record<AssetStatus, number>> }
export interface MyAsset {
  id: number; asset_code: string; name: string; category: { id: number; name: string } | null; brand: string | null; model_number: string | null;
  serial_number: string | null; warranty_until: string | null; assigned_on: string;
}
