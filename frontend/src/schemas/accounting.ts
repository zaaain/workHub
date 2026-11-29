import { z } from 'zod';

import { BANK_ACCOUNT_KINDS, VOUCHER_TYPES } from '@/types/contracts';

import { nameField, phoneField } from './common';

/** NaN (empty number input) counts as 0. */
const amount = z.union([
  z.nan().transform(() => 0),
  z.number().min(0, 'validation.min0').max(1_000_000_000_000, 'validation.tooLarge'),
]);

const cents = (n: number) => Math.round(n * 100);

export const voucherLineSchema = z
  .object({
    accountId: z.string().min(1, 'validation.pickAccount'),
    debit: amount,
    credit: amount,
    memo: z.string().trim().max(200, 'validation.tooLong'),
  })
  .refine((l) => !(l.debit > 0 && l.credit > 0), {
    path: ['credit'],
    error: 'validation.debitOrCredit',
  });

export const voucherSchema = z
  .object({
    type: z.enum(VOUCHER_TYPES),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'validation.dateRequired'),
    narration: z
      .string()
      .trim()
      .min(2, 'validation.narrationRequired')
      .max(300, 'validation.tooLong'),
    reference: z.string().trim().max(60, 'validation.tooLong'),
    lines: z.array(voucherLineSchema),
  })
  .superRefine((v, ctx) => {
    const used = v.lines.filter((l) => l.debit > 0 || l.credit > 0);
    if (used.length < 2) {
      ctx.addIssue({ code: 'custom', path: ['lines'], message: 'validation.twoLines' });
      return;
    }
    const dr = used.reduce((s, l) => s + cents(l.debit), 0);
    const cr = used.reduce((s, l) => s + cents(l.credit), 0);
    if (dr !== cr)
      ctx.addIssue({ code: 'custom', path: ['lines'], message: 'validation.unbalanced' });
  });
export type VoucherValues = z.input<typeof voucherSchema>;
export type VoucherOutput = z.output<typeof voucherSchema>;

/** Debit and credit totals of the lines (cents-exact). */
export function voucherTotals(lines: readonly { debit: number; credit: number }[]) {
  const n = (x: number) => (Number.isFinite(x) ? cents(x) : 0);
  const debit = lines.reduce((s, l) => s + n(l.debit), 0) / 100;
  const credit = lines.reduce((s, l) => s + n(l.credit), 0) / 100;
  return { debit, credit, balanced: debit === credit && debit > 0 };
}

const optionalText = (max: number) => z.string().trim().max(max, 'validation.tooLong');

export const partySchema = z.object({
  name: nameField,
  contactPerson: optionalText(80),
  phone: phoneField,
  email: z.union([z.literal(''), z.email('auth.errors.emailInvalid')]),
  city: optionalText(60),
  address: optionalText(200),
  cnic: z.union([z.literal(''), z.string().regex(/^\d{5}-\d{7}-\d$/, 'validation.cnic')]),
  ntn: optionalText(20),
  openingBalance: amount,
});
export type PartyValues = z.input<typeof partySchema>;

export const bankSchema = z.object({
  title: nameField,
  bankName: nameField,
  accountNumber: z.string().trim().min(4, 'validation.required').max(34, 'validation.tooLong'),
  branch: optionalText(80),
  kind: z.enum(BANK_ACCOUNT_KINDS),
  openingBalance: amount,
});
export type BankValues = z.input<typeof bankSchema>;

export const accountSchema = z.object({
  parentId: z.string().min(1, 'validation.pickAccount'),
  name: nameField,
  isGroup: z.boolean(),
  description: optionalText(200),
});
export type AccountValues = z.infer<typeof accountSchema>;

export const importSchema = z
  .object({
    accountId: z.string().min(1, 'validation.pickAccount'),
    counterAccountId: z.string().min(1, 'validation.pickAccount'),
  })
  .refine((v) => v.accountId !== v.counterAccountId, {
    path: ['counterAccountId'],
    error: 'accounting.import.sameAccount',
  });
export type ImportValues = z.infer<typeof importSchema>;
