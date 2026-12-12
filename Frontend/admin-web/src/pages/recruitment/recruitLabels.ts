import type { AStatus, ApplicantRow, Stage } from '../../models/recruitment';

export const pretty = (s: string) => s.replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
export const STAGE_TEXT: Record<Stage, string> = {
  APPLICANT: 'Applicant', VERIFICATION: 'Verification', ONBOARDING: 'Onboarding', COMPLETED: 'Joined', CLOSED: 'Closed',
};
export const position = (a: Pick<ApplicantRow, 'designation' | 'position_title'>) => a.designation?.name ?? a.position_title ?? '—';

/** Status moves the backend allows from the applicant stage; later stages only allow closing. */
export function statusMoves(stage: Stage, status: AStatus): { to: AStatus; label: string; danger?: boolean }[] {
  if (stage === 'APPLICANT') {
    const all: { to: AStatus; label: string; danger?: boolean }[] = [
      { to: 'SHORTLISTED', label: 'Shortlist' }, { to: 'SELECTED', label: 'Select for verification' }, { to: 'PENDING', label: 'Back to pending' },
      { to: 'REJECTED', label: 'Reject', danger: true }, { to: 'WITHDRAWN', label: 'Mark withdrawn', danger: true },
    ];
    return all.filter((m) => m.to !== status);
  }
  if (stage === 'VERIFICATION' || stage === 'ONBOARDING') return [{ to: 'REJECTED', label: 'Reject', danger: true }, { to: 'WITHDRAWN', label: 'Mark withdrawn', danger: true }];
  if (stage === 'CLOSED') return [{ to: 'PENDING', label: 'Reopen' }];
  return [];
}
export const CHECK_HINT: Record<string, string> = {
  PERSONAL_DETAILS: 'Name, contact and address match the documents.', IDENTITY: 'ID and address proof seen and genuine.',
  EDUCATION: 'Education certificates checked.', EXPERIENCE: 'Previous employment checked.',
  SALARY_OFFER: 'Ticks itself when an offer exists.', OFFER_ACCEPTANCE: 'Ticks itself when the candidate accepts (or HR records it).',
  JOINING_CONFIRMED: 'The candidate confirmed the joining date.', EMPLOYEE_DETAILS: 'PAN, bank and emergency details collected.', DOCUMENTS: 'Joining documents received.',
  SALARY_ASSIGNMENT: 'Created automatically when you confirm joining.', ACCOUNT_CREATION: 'Created automatically when you confirm joining.',
};
