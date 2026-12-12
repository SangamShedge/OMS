export interface StateItem { id: number; state_code: string | null; state_name: string }
export interface DistrictItem { id: number; state_id: number; district_name: string }
export interface TalukaItem { id: number; state_id: number; district_id: number; taluka_name: string }

/** What LocationPicker reports. Branch/organization use ids, employees use names. */
export interface LocationValue {
  stateId: number | null;
  stateName: string | null;
  districtId: number | null;
  districtName: string | null;
  talukaId: number | null;
  talukaName: string | null;
}

/** pincode/lookup (batch 35/36). found=false -> let the user type the address. */
export interface PincodeInfo {
  found: boolean;
  pincode: string;
  state?: string | null;
  state_id?: number | null;
  district?: string | null;
  district_id?: number | null;
  districts?: string[];
  district_options?: { id: number; name: string }[];
  talukas?: string[];
  taluka_options?: { id: number; name: string; district_id: number }[];
  cities?: string[];
  localities?: string[];
  latitude?: number | null;
  longitude?: number | null;
}

/** pincode/search row */
export interface PincodeHit {
  pincode: string; locality: string; taluka: string | null; district: string | null; state: string | null;
  taluka_id: number | null; district_id: number | null; state_id: number | null;
}
