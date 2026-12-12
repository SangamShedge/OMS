import { Check, Clock, X } from 'lucide-react';
import { fmtDateTime } from '../core/format';
import { InfoTip } from './InfoTip';
import { APPROVAL_HELP } from '../config/approvalHelp';
import type { ApprovalBlock, ApprovalStage } from '../models/approvals';

/**
 * ONE approval stepper for every record that carries an `approval` block (backend batches 28-29):
 * leave, reimbursement, attendance requests, shift swaps, work diary, gate pass, comp-off, optional holiday,
 * payroll runs and payouts. 1 level = a single step, 2 levels = both steps.
 */
const stateOf = (s: ApprovalStage): 'done' | 'current' | 'rejected' | 'todo' => {
  const v = String(s.action ?? s.status ?? '').toUpperCase();
  if (v === 'APPROVED' || v === 'REQUESTED') return 'done';
  if (v === 'REJECTED') return 'rejected';
  if (v === 'PENDING') return 'current';
  return 'todo';
};

export function ApprovalSteps({ approval, compact = false }: { approval: ApprovalBlock | null | undefined; compact?: boolean }) {
  if (!approval) return null;
  if (approval.issued) return <div className="small muted">Issued directly, no approval needed.</div>;
  if (approval.levels === 0) return <div className="small muted">No approval needed.</div>;
  let stages = approval.stages ?? [];
  if (stages.length === 0) {
    // no decision yet: draw the steps the workflow will use
    stages = Array.from({ length: Math.max(1, approval.levels) }, (_, i) => ({
      stage: i + 1, label: i === 0 ? 'Usual approver' : (approval.final_approver ?? 'Final approver'),
      action: approval.current_stage === i + 1 ? 'PENDING' : null, by_name: null, at: null, note: null,
    }));
  }
  return (
    <div className="approval-steps-wrap">
    <ol className={`approval-steps ${compact ? 'compact' : ''}`} aria-label="Approval steps">
      {stages.map((s) => {
        const st = stateOf(s);
        return (
          <li key={s.stage} className={st}>
            <span className="bubble" aria-hidden="true">
              {st === 'done' ? <Check size={13} /> : st === 'rejected' ? <X size={13} /> : st === 'current' ? <Clock size={13} /> : s.stage}
            </span>
            <span className="txt">
              <b>{approval.levels > 1 ? `Step ${s.stage}: ` : ''}{s.label || (s.stage === 1 ? 'Approver' : 'Final approver')}</b>
              {!compact && <small>
                {st === 'done' && `${String(s.action ?? s.status).toUpperCase() === 'REQUESTED' ? 'Requested' : 'Approved'}${s.by_name ? ` by ${s.by_name}` : ''}${s.at ? ` · ${fmtDateTime(s.at)}` : ''}`}
                {st === 'rejected' && `Rejected${s.by_name ? ` by ${s.by_name}` : ''}${s.at ? ` · ${fmtDateTime(s.at)}` : ''}`}
                {st === 'current' && 'Waiting for a decision'}
                {st === 'todo' && 'Not reached yet'}
                {s.note ? ` · “${s.note}”` : ''}
              </small>}
            </span>
          </li>
        );
      })}
    </ol>
    {!compact && approval.levels > 1 && <InfoTip label="About approval steps">{stages.some((s) => String(s.action ?? '').toUpperCase() === 'REQUESTED') ? APPROVAL_HELP.makerChecker : APPROVAL_HELP.levels}</InfoTip>}
    </div>
  );
}

/** Short text for a list cell: "Step 2 of 2 (HR)" while a 2-level request is half way. */
export function approvalHint(a: ApprovalBlock | null | undefined): string {
  if (!a || a.levels < 2 || !a.current_stage) return '';
  const label = a.current_stage >= 2 ? (a.final_approver ?? 'final approver') : 'usual approver';
  return `Step ${a.current_stage} of ${a.levels} (${label})`;
}
