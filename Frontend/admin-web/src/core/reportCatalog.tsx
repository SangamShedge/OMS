/**
 * reportCatalog.tsx: WHICH REPORTS THIS PERSON MAY OPEN.
 * Loads reports/list/ once after login. The sidebar's "Reports" group, the report page and the small "Report" shortcut
 * on module pages all read it, so the menu appears only when at least one report is allowed.
 */
import { createContext, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { useAuth } from './auth';
import * as svc from '../services/reports';
import type { ReportList, ReportMeta } from '../models/reports';

interface Ctx { reports: ReportMeta[]; features: ReportList['organization_features'] | null; loading: boolean; find: (key: string) => ReportMeta | undefined }
const C = createContext<Ctx>({ reports: [], features: null, loading: false, find: () => undefined });
export const useReportCatalog = () => useContext(C);

export function ReportCatalogProvider({ children }: { children: ReactNode }) {
  const { profile } = useAuth();
  const [data, setData] = useState<ReportList | null>(null); const [loading, setLoading] = useState(false);
  const who = profile?.id;
  const organization = profile?.organization?.id;
  useEffect(() => {
    if (!who) { setData(null); return; }
    let live = true; setData(null); setLoading(true);
    void svc.reportList().then((r) => { if (live) { setData(r.ok ? r.data : null); setLoading(false); } });
    return () => { live = false; };
  }, [who, organization]);
  const reports = data?.reports ?? [];
  return <C.Provider value={{ reports, features: data?.organization_features ?? null, loading, find: (k) => reports.find((r) => r.key === k) }}>{children}</C.Provider>;
}
