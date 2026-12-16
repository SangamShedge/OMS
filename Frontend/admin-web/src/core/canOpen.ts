import { useCallback } from 'react';
import { MENU, ROUTE_PERMISSIONS, itemAllowed } from '../config/menu';
import { useAuth } from './auth';

/** Same rule as the route guard: may this person open `path`? Use it before showing a link, so nobody is sent to "no access". */
export function useCanOpen() {
  const { canAny, profile } = useAuth();
  return useCallback((path: string) => {
    const clean = path.split('?')[0];
    const extra = ROUTE_PERMISSIONS.find((r) => clean.startsWith(r.prefix));
    if (extra) return canAny(extra.anyOf);
    const item = MENU.flatMap((g) => g.items).find((i) => i.path === clean);
    if (!item) return true;
    return itemAllowed(item, { canAny, isManager: !!profile?.reporting_manager?.is_reporting_manager, hasEmployee: !!profile?.employee });
  }, [canAny, profile]);
}
