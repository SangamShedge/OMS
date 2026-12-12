import type { AssetStatus, Condition } from '../../models/assets';

export const ASSET_STATUS_TEXT: Record<AssetStatus, string> = { AVAILABLE: 'Available', ASSIGNED: 'Assigned', IN_REPAIR: 'In repair', RETIRED: 'Retired', LOST: 'Lost' };
export const COND_TEXT: Record<Condition, string> = { NEW: 'New', GOOD: 'Good', FAIR: 'Fair', DAMAGED: 'Damaged' };
/** Colours for the status chip (the shared StatusBadge has no entries for these). */
export const ASSET_TONE: Record<AssetStatus, 'good' | 'info' | 'pending' | 'neutral' | 'bad'> = { AVAILABLE: 'good', ASSIGNED: 'info', IN_REPAIR: 'pending', RETIRED: 'neutral', LOST: 'bad' };
