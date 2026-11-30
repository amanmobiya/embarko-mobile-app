import type { MaskedPayoutMethod, PayoutMethodInput } from '@/shared/types';

/**
 * Where earnings are sent: a bank account or PayPal. The same fields as the
 * web panel's payout form. Checked on the phone before sending, so a missing
 * field is said beside it and not after a round trip.
 *
 * Plain functions on purpose. A form library and a validation library
 * together added close to 1 MB to the app for these five fields.
 */
export type PayoutForm = {
  method: 'bank' | 'paypal';
  accountName: string;
  bankName: string;
  accountNumber: string;
  ifsc: string;
  email: string;
};

export const EMPTY_PAYOUT: PayoutForm = {
  method: 'bank',
  accountName: '',
  bankName: '',
  accountNumber: '',
  ifsc: '',
  email: '',
};

export type PayoutErrors = Partial<Record<keyof PayoutForm, string>>;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** What is wrong, by field. Empty when the form can be sent. */
export function payoutErrors(form: PayoutForm): PayoutErrors {
  const errors: PayoutErrors = {};
  if (form.method === 'paypal') {
    if (!EMAIL.test(form.email.trim())) errors.email = 'Use the email of your PayPal account.';
    return errors;
  }
  if (!form.accountName.trim()) errors.accountName = 'Add the account holder’s name.';
  if (!form.bankName.trim()) errors.bankName = 'Add the bank’s name.';
  if (!/^[0-9]{6,20}$/.test(form.accountNumber.trim())) {
    errors.accountNumber = 'Use the account number, digits only.';
  }
  if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(form.ifsc.trim().toUpperCase())) {
    errors.ifsc = 'Use the 11-character IFSC code, like HDFC0001234.';
  }
  return errors;
}

/** The checked form, as the API takes it: trimmed, and only the chosen method's fields. */
export function toPayoutInput(form: PayoutForm): PayoutMethodInput {
  if (form.method === 'paypal') return { method: 'paypal', email: form.email.trim() };
  return {
    method: 'bank',
    accountName: form.accountName.trim(),
    bankName: form.bankName.trim(),
    accountNumber: form.accountNumber.trim(),
    ifsc: form.ifsc.trim().toUpperCase(),
  };
}

/** One sentence on where they are paid today. The full account number never comes back. */
export function payoutLine(current: MaskedPayoutMethod | null): string {
  if (!current) return 'Add where we should send your earnings.';
  if (current.method === 'paypal') return `PayPal to ${current.email}.`;
  return `Bank transfer to ${current.accountName}, ${current.bankName} account ending ${current.last4} (${current.ifsc}).`;
}
