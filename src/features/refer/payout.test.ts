import { EMPTY_PAYOUT, payoutErrors, payoutLine, toPayoutInput } from './payout';

const bank = {
  ...EMPTY_PAYOUT,
  accountName: ' Asha Rao ',
  bankName: 'HDFC',
  accountNumber: '123456789012',
  ifsc: 'hdfc0001234',
};

describe('payout details', () => {
  it('accepts a bank account and tidies it before sending', () => {
    expect(payoutErrors(bank)).toEqual({});
    expect(toPayoutInput(bank)).toEqual({
      method: 'bank',
      accountName: 'Asha Rao',
      bankName: 'HDFC',
      accountNumber: '123456789012',
      ifsc: 'HDFC0001234',
    });
  });

  it('says what is wrong beside each field', () => {
    const errors = payoutErrors({ ...bank, accountName: '', accountNumber: '12-34', ifsc: 'nope' });
    expect(Object.keys(errors).sort()).toEqual(['accountName', 'accountNumber', 'ifsc']);
    expect(errors.ifsc).toMatch(/IFSC/);
  });

  it('accepts PayPal by email only, and sends nothing else', () => {
    const paypal = { ...bank, method: 'paypal' as const, email: ' a@b.co ' };
    expect(payoutErrors(paypal)).toEqual({});
    expect(toPayoutInput(paypal)).toEqual({ method: 'paypal', email: 'a@b.co' });
    expect(payoutErrors({ ...paypal, email: 'not-an-email' }).email).toBeDefined();
  });

  it('says where they are paid without the full account number', () => {
    expect(payoutLine(null)).toBe('Add where we should send your earnings.');
    expect(payoutLine({ method: 'paypal', email: 'a@b.co' })).toBe('PayPal to a@b.co.');
    expect(
      payoutLine({
        method: 'bank',
        accountName: 'Asha',
        bankName: 'HDFC',
        last4: '9012',
        ifsc: 'HDFC0001234',
      }),
    ).toBe('Bank transfer to Asha, HDFC account ending 9012 (HDFC0001234).');
  });
});
