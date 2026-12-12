import { useState } from 'react';
import { useToast } from '../../components/Toast';
import { downloadBlob } from '../../core/xlsx';
import { explain } from '../../core/helpers';
import * as svc from '../../services/payroll';

/** Download a payslip PDF. Only finalized payslips exist; the backend says "Payslip not found." otherwise. */
export function usePayslip() {
  const toast = useToast();
  const [busyId, setBusyId] = useState<number | null>(null);
  async function download(recordId: number) {
    setBusyId(recordId);
    const r = await svc.payslipDownload(recordId);
    setBusyId(null);
    if (!r.ok || !r.data) { toast.err(r.ok ? 'The payslip could not be downloaded.' : explain(r)); return; }
    downloadBlob(r.data.blob, r.data.filename);
  }
  return { download, busyId };
}
