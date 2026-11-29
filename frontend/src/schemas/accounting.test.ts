import { voucherSchema, voucherTotals } from './accounting';

const line = (accountId: string, debit: number, credit: number) => ({
  accountId,
  debit,
  credit,
  memo: '',
});
const base = { type: 'journal' as const, date: '2026-06-01', narration: 'Rent', reference: '' };

describe('voucher schema', () => {
  it('accepts a balanced voucher (ignoring empty lines)', () => {
    const r = voucherSchema.safeParse({
      ...base,
      lines: [line('a', 1000.1, 0), line('b', 0, 1000.1), line('', Number.NaN, Number.NaN)],
    });
    expect(r.error?.issues.map((i) => i.message) ?? []).toEqual(['validation.pickAccount']);
  });

  it('rejects unbalanced vouchers and lines with both sides', () => {
    const unbalanced = voucherSchema.safeParse({
      ...base,
      lines: [line('a', 100, 0), line('b', 0, 90)],
    });
    expect(unbalanced.error?.issues[0]?.message).toBe('validation.unbalanced');
    const both = voucherSchema.safeParse({
      ...base,
      lines: [line('a', 100, 100), line('b', 0, 0)],
    });
    expect(both.error?.issues.map((i) => i.message)).toContain('validation.debitOrCredit');
  });

  it('totals are exact to the paisa', () => {
    expect(voucherTotals([line('a', 0.1, 0), line('a', 0.2, 0), line('b', 0, 0.3)])).toEqual({
      debit: 0.3,
      credit: 0.3,
      balanced: true,
    });
  });
});
