import { Link, useLocation } from 'react-router-dom';
import { FileSpreadsheet } from 'lucide-react';
import { useReportCatalog } from '../core/reportCatalog';
import { SHORTCUTS } from '../pages/reports/reportMeta';

/** Small "Report" button for module pages. Shows only on pages that have a report AND only if this person may open it. */
export function ReportShortcut() {
  const { pathname } = useLocation(); const { find } = useReportCatalog();
  const s = SHORTCUTS[pathname];
  if (!s || !find(s.report)) return null;
  const qs = s.params ? `?${new URLSearchParams(s.params).toString()}` : '';
  return <Link className="btn" to={`/reports/${s.report}${qs}`} title="Open the matching report"><FileSpreadsheet size={16} /> Report</Link>;
}
