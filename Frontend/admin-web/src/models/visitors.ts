/** Types for the visitors app (read from backend/app/visitors/serializers.py and admin.txt / employee.txt). */

export const PURPOSES = ['MEETING', 'INTERVIEW', 'CLIENT', 'VENDOR', 'DELIVERY', 'PERSONAL', 'OTHER'] as const;
export const PURPOSE_TEXT: Record<string, string> = { MEETING: 'Meeting', INTERVIEW: 'Interview', CLIENT: 'Client visit', VENDOR: 'Vendor', DELIVERY: 'Delivery', PERSONAL: 'Personal', OTHER: 'Other' };
export const ID_TYPES = ['AADHAAR', 'PAN', 'DL', 'PASSPORT', 'VOTER_ID', 'OTHER'] as const;
export const ID_TEXT: Record<string, string> = { AADHAAR: 'Aadhaar', PAN: 'PAN', DL: 'Driving licence', PASSPORT: 'Passport', VOTER_ID: 'Voter ID', OTHER: 'Other' };

export interface Visit {
  id: number; visit_code: string; visitor_name: string; visitor_mobile: string; visitor_email: string | null; visitor_company: string | null; visitor_count: number;
  purpose: string; purpose_note: string | null; host: { id: number; employee_code: string; full_name: string } | null; branch: { id: number; name: string } | null;
  check_in_at: string | null; check_out_at: string | null; is_inside: boolean; id_proof_type: string | null; id_proof_last4: string | null;
  photo: string | null; badge_number: string | null; vehicle_number: string | null; notes: string | null; created_at: string; updated_at: string;
}
export interface Lookup { found: boolean; visit_count: number; visitor_name?: string; visitor_email?: string | null; visitor_company?: string | null; last_visit_at?: string; last_purpose?: string }
export interface MyVisit {
  id: number; visit_code: string; visitor_name: string; visitor_mobile: string; visitor_company: string | null; visitor_count: number;
  purpose: string; purpose_note: string | null; check_in_at: string | null; check_out_at: string | null;
}
