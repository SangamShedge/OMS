import { SelectField, DateField, TextField } from '../../components/Field';
import { PAY_METHODS } from '../../models/business';
import type { FieldErrors } from '../../models/common';
import { opts, today } from './labels';

export interface PayState { payment_status: 'paid' | 'unpaid'; payment_date: string; payment_method: string; reference_number: string }
export const payBlank: PayState = { payment_status: 'unpaid', payment_date: '', payment_method: '', reference_number: '' };

/** Paid / unpaid and, when paid, the date and how. Used by expenses and monthly entries. */
export function PayFields({ v, set, errs }: { v: PayState; set: (p: Partial<PayState>) => void; errs: FieldErrors }) {
  return (
    <div className="form-2">
      <SelectField label="Payment" allowEmpty={false} value={v.payment_status} error={errs.payment_status}
        onChange={(s) => set(s === 'paid' ? { payment_status: 'paid', payment_date: v.payment_date || today(), payment_method: v.payment_method || 'bank_transfer' } : { payment_status: 'unpaid', payment_date: '', payment_method: '' })}
        options={[{ value: 'unpaid', label: 'Not paid yet' }, { value: 'paid', label: 'Paid' }]} />
      {v.payment_status === 'paid' && <>
        <DateField label="Paid on" required value={v.payment_date} max={today()} onChange={(x) => set({ payment_date: x })} error={errs.payment_date} />
        <SelectField label="Paid by" required allowEmpty={false} value={v.payment_method} onChange={(x) => set({ payment_method: x })} options={opts(PAY_METHODS)} error={errs.payment_method} />
      </>}
      <TextField label="Reference / bill number" value={v.reference_number} onChange={(x) => set({ reference_number: x })} error={errs.reference_number} maxLength={100} />
    </div>
  );
}
/** Body fields for a PayState: paid details are sent only when paid. */
export const payBody = (v: PayState) => ({ payment_status: v.payment_status, reference_number: v.reference_number.trim(), ...(v.payment_status === 'paid' ? { payment_date: v.payment_date, payment_method: v.payment_method } : {}) });
export function payCheck(v: PayState): FieldErrors {
  const e: FieldErrors = {};
  if (v.payment_status === 'paid') { if (!v.payment_date) e.payment_date = 'Choose the payment date.'; if (!v.payment_method) e.payment_method = 'Choose how it was paid.'; }
  return e;
}
