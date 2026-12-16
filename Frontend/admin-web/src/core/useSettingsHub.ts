import { useMemo } from 'react';
import type { LucideIcon } from 'lucide-react';
import { MENU, itemAllowed } from '../config/menu';
import { SETTINGS_HUB } from '../config/settingsHub';
import type { HubArea } from '../config/settingsHub';
import { useAuth } from './auth';

export interface HubCard { path: string; label: string; text: string; keywords: string; icon: LucideIcon }
export interface HubAreaView extends Omit<HubArea, 'entries'> { cards: HubCard[] }

/**
 * The settings hub as this person sees it: only pages their permissions open (same rule as the sidebar and the
 * route guard). `hasAdmin` is false when they can open none of the company / module settings.
 */
export function useSettingsHub() {
  const { canAny, profile, organizations } = useAuth();
  const multiOrg = organizations.length > 1;
  const isManager = !!profile?.reporting_manager?.is_reporting_manager;
  const hasEmployee = !!profile?.employee;
  return useMemo(() => {
    const items = new Map(MENU.flatMap((g) => g.items).map((i) => [i.path, i]));
    const areas: HubAreaView[] = SETTINGS_HUB.map(({ entries, ...area }) => ({
      ...area,
      cards: entries.flatMap((e) => {
        const item = items.get(e.path);
        if (!item || (item.devOnly && !import.meta.env.DEV)) return [];
        if (e.path === '/organizations' && !multiOrg) return [];
        if (item.navAnyOf && !profile?.is_org_owner && !canAny(item.navAnyOf)) return [];
        if (!itemAllowed(item, { canAny, isManager, hasEmployee })) return [];
        return [{ path: e.path, label: item.label, text: e.text, keywords: e.keywords ?? '', icon: item.icon }];
      }),
    })).filter((a) => a.cards.length > 0);
    return { areas, hasAdmin: areas.some((a) => !a.personal) };
  }, [canAny, isManager, hasEmployee, multiOrg]);
}
