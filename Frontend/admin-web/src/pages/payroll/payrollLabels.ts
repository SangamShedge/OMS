import type { SalaryComponent, SalaryStructure } from '../../models/payroll';

/** Plain names for component roles and enums, shared by the payroll pages. */
export const ROLE_LABEL: Record<string, string> = {
  BASIC: 'Basic pay', DA: 'Dearness allowance', HRA: 'House rent allowance', ALLOWANCE: 'Allowance', BONUS: 'Bonus', OT: 'Overtime',
  PF_EMPLOYEE: 'PF (employee)', PF_EMPLOYER: 'PF (employer)', ESI_EMPLOYEE: 'ESI (employee)', ESI_EMPLOYER: 'ESI (employer)',
  LATE: 'Late deduction', PT: 'Professional tax', TDS: 'Income tax (TDS)', LWF: 'Labour welfare fund', OTHER: 'Other',
};
export const EARNING_ROLES = ['BASIC', 'DA', 'HRA', 'ALLOWANCE', 'BONUS', 'OT', 'OTHER'];
export const DEDUCTION_ROLES = ['OTHER', 'TDS', 'PT', 'LWF', 'PF_EMPLOYEE', 'ESI_EMPLOYEE'];

/** "6.23 LPA" style helpers live in core/format.ts; this is the text for how a component is calculated. */
export function calcText(c: SalaryComponent, all: SalaryComponent[]): string {
  if (c.calculation_type === 'FIXED') return 'Fixed amount';
  const base = all.find((x) => x.id === c.percentage_of_component);
  return `% of ${base ? base.name : 'gross'}`;
}

/** A structure that carries a "balancing" earning or percentage parts is a package template (it needs a CTC / gross when assigned). */
export const isTemplate = (s: SalaryStructure) => s.components.some((c) => c.is_balancing);

export const RUN_STATUS_TEXT: Record<string, string> = {
  DRAFT: 'Draft', GENERATED: 'Generated – under review', FINALIZED: 'Finalized',
};

export interface Hint { text: string; to?: string; toLabel?: string }
/** Turns a backend payroll message into "what do I do about it" advice. Returns null when there is nothing to add. */
export function hintFor(message: string): Hint | null {
  const m = message.toLowerCase();
  if (m.includes('no salary assignment') || m.includes('salary assignment found')) return { text: 'Give this employee a salary, then recheck.', to: '/payroll/assignments', toLabel: 'Salary assignments' };
  if (m.includes('no shift assigned') || m.includes('no scheduled working days')) return { text: 'Assign a shift to this employee, then recalculate.', to: '/shift-assignments', toLabel: 'Shift assignments' };
  if (m.includes('no attendance record') || m.includes('held for review') || m.includes('not evaluated')) return { text: 'Fix the attendance for those days (mark absent days or correct punches), then recalculate. Or accept the payslip with a note.', to: '/attendance', toLabel: 'Attendance' };
  if (m.includes('no earning') || m.includes('no components')) return { text: 'The salary structure has no earnings. Add components to it, then regenerate.', to: '/payroll/structures', toLabel: 'Salary structures' };
  if (m.includes('bank details')) return { text: 'Add the employee\'s bank account number and IFSC to their profile, or pay in cash.', to: '/employees', toLabel: 'Employees' };
  if (m.includes('not employed')) return { text: 'Check the employee\'s joining and exit dates. Days outside employment are unpaid.' };
  if (m.includes('does not cover') || m.includes('not the whole period') || m.includes('covers')) return { text: 'The salary assignment does not cover the whole period. Check the dates.', to: '/payroll/assignments', toLabel: 'Salary assignments' };
  if (m.includes('rate') && m.includes('statutory')) return { text: 'Statutory rates are maintained centrally. Ask the platform administrator to add the missing rate.' };
  return null;
}
