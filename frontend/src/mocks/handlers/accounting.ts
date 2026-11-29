import { http, HttpResponse } from 'msw';
import { z } from 'zod';

import {
  db,
  newId,
  save,
  type MockAccount,
  type MockBank,
  type MockCompany,
  type MockParty,
} from '@/mocks/db';
import {
  accountByTag,
  accountingDashboard,
  accountsOf,
  addAccount,
  balanceOf,
  ensureChart,
  ledger,
  outstanding,
  postVoucher,
  statements,
  subtree,
  toAccountDto,
  toPartyDto,
  toVoucherDto,
  totals,
  trialBalance,
} from '@/mocks/db/ledger';
import {
  BANK_ACCOUNT_KINDS,
  IMPORT_MAX_ROWS,
  PARTY_KINDS,
  VOUCHER_TYPES,
  type ApiResponse,
  type BankDto,
} from '@/types/contracts';
import { todayISO } from '@/utils/date';

import { apiUrl, dateParam, errorResponse, guard, readBody, withMock } from './utils';

const read = { company: true, module: 'accounting', permission: 'accounting:read' } as const;
const write = { company: true, module: 'accounting', permission: 'accounting:write' } as const;

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD');
const amount = z.number().min(0).max(1_000_000_000_000);
const text = (max: number) => z.string().trim().max(max);

const accountSchema = z.object({
  parentId: z.string(),
  name: z.string().trim().min(2, 'Name is too short').max(80),
  isGroup: z.boolean(),
  description: text(200).optional(),
});
const accountUpdateSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  description: text(200).optional(),
});

const partyFields = {
  name: z.string().trim().min(2, 'Name is too short').max(120),
  contactPerson: text(80).optional(),
  phone: text(30).optional(),
  email: z.union([z.literal(''), z.email('Enter a valid email address')]).optional(),
  city: text(60).optional(),
  address: text(200).optional(),
  cnic: z
    .union([z.literal(''), z.string().regex(/^\d{5}-\d{7}-\d$/, 'Use 12345-1234567-1')])
    .optional(),
  ntn: text(20).optional(),
};
const partySchema = z.object({
  kind: z.enum(PARTY_KINDS),
  ...partyFields,
  openingBalance: amount.optional(),
});
const partyUpdateSchema = z
  .object({ ...partyFields, status: z.enum(['active', 'inactive']).optional() })
  .partial();

const bankSchema = z.object({
  title: z.string().trim().min(2, 'Title is too short').max(80),
  bankName: z.string().trim().min(2, 'Bank name is too short').max(80),
  accountNumber: z.string().trim().min(4, 'Account number is too short').max(34),
  branch: text(80).optional(),
  kind: z.enum(BANK_ACCOUNT_KINDS),
  openingBalance: amount.optional(),
});

const lineSchema = z.object({
  accountId: z.string(),
  debit: amount,
  credit: amount,
  memo: text(200).optional(),
});
const voucherSchema = z.object({
  type: z.enum(VOUCHER_TYPES),
  date: isoDate,
  narration: z.string().trim().min(2, 'Add a narration').max(300),
  reference: text(60).optional(),
  lines: z.array(lineSchema).min(2, 'Add at least two lines').max(50),
});
const importSchema = z.object({
  accountId: z.string(),
  counterAccountId: z.string(),
  rows: z
    .array(z.object({ date: isoDate, narration: text(300), debit: amount, credit: amount }))
    .min(1, 'No rows to import')
    .max(IMPORT_MAX_ROWS, `At most ${IMPORT_MAX_ROWS} rows per import`),
});

const cents = (n: number) => Math.round(n * 100);

function setup(company: MockCompany) {
  ensureChart(db(), company);
}

function postingAccount(companyId: string, id: string): MockAccount | undefined {
  return accountsOf(db(), companyId).find((a) => a.id === id && !a.isGroup);
}

function toBankDto(companyId: string, bank: MockBank): BankDto {
  const account = accountsOf(db(), companyId).find((a) => a.id === bank.accountId);
  const { companyId: _c, ...rest } = bank;
  return {
    ...rest,
    code: account?.code ?? '',
    balance: account ? balanceOf(db(), account, totals(db(), companyId)) : 0,
  };
}

/** Opening balance against Opening Balance Equity. Debit-normal accounts are debited. */
function postOpening(
  company: MockCompany,
  account: MockAccount,
  value: number,
  userId: string,
  credit = false,
) {
  if (!value) return;
  const opening = accountByTag(db(), company.id, 'opening');
  postVoucher(db(), {
    companyId: company.id,
    type: 'journal',
    date: todayISO(),
    narration: `Opening balance: ${account.name}`,
    reference: '',
    lines: credit
      ? [
          { accountId: opening.id, debit: value, credit: 0, memo: '' },
          { accountId: account.id, debit: 0, credit: value, memo: '' },
        ]
      : [
          { accountId: account.id, debit: value, credit: 0, memo: '' },
          { accountId: opening.id, debit: 0, credit: value, memo: '' },
        ],
    source: 'opening',
    createdBy: userId,
  });
}

function rangeParams(request: Request) {
  const year = todayISO().slice(0, 4);
  const from = dateParam(request, 'from', `${year}-01-01`);
  const to = dateParam(request, 'to', todayISO());
  return from && to && from <= to ? { from, to } : null;
}

const invalidRange = () =>
  errorResponse(422, 'VALIDATION_ERROR', 'Invalid date range.', { from: 'Invalid date range.' });

export const accountingHandlers = [
  http.get(
    apiUrl('/accounting/dashboard'),
    withMock(({ request }) => {
      const { company, error } = guard(request, read);
      if (error) return error;
      setup(company);
      return HttpResponse.json(
        accountingDashboard(db(), company) satisfies ApiResponse<'GET /accounting/dashboard'>,
      );
    }),
  ),

  /* ------------------------------------------------------------------ chart of accounts */

  http.get(
    apiUrl('/accounting/accounts'),
    withMock(({ request }) => {
      const { company, error } = guard(request, read);
      if (error) return error;
      setup(company);
      const sums = totals(db(), company.id);
      const rows = accountsOf(db(), company.id)
        .sort((a, b) => a.code.localeCompare(b.code))
        .map((a) => toAccountDto(db(), a, sums));
      return HttpResponse.json(rows satisfies ApiResponse<'GET /accounting/accounts'>);
    }),
  ),

  http.post(
    apiUrl('/accounting/accounts'),
    withMock(async ({ request }) => {
      const { company, error } = guard(request, write);
      if (error) return error;
      setup(company);
      const body = await readBody(request, accountSchema);
      if (body.error) return body.error;
      const parent = accountsOf(db(), company.id).find((a) => a.id === body.data.parentId);
      if (!parent?.isGroup) {
        return errorResponse(422, 'VALIDATION_ERROR', 'Pick a group account as the parent.', {
          parentId: 'Pick a group account as the parent.',
        });
      }
      if (parent.code.length >= 10) {
        return errorResponse(422, 'VALIDATION_ERROR', 'The chart is at most four levels deep.', {
          parentId: 'The chart is at most four levels deep.',
        });
      }
      const account = addAccount(db(), parent, body.data.name, {
        isGroup: body.data.isGroup,
        description: body.data.description ?? '',
      });
      save();
      return HttpResponse.json(
        toAccountDto(
          db(),
          account,
          totals(db(), company.id),
        ) satisfies ApiResponse<'POST /accounting/accounts'>,
        { status: 201 },
      );
    }),
  ),

  http.patch(
    apiUrl('/accounting/accounts/:id'),
    withMock(async ({ request, params }) => {
      const { company, error } = guard(request, write);
      if (error) return error;
      const body = await readBody(request, accountUpdateSchema);
      if (body.error) return body.error;
      const account = accountsOf(db(), company.id).find((a) => a.id === String(params.id));
      if (!account) return errorResponse(404, 'NOT_FOUND', 'Account not found.');
      if (account.system && body.data.name && body.data.name !== account.name) {
        return errorResponse(409, 'SYSTEM_ACCOUNT', 'Built-in accounts cannot be renamed.', {
          name: 'Built-in accounts cannot be renamed.',
        });
      }
      if (body.data.name) account.name = body.data.name;
      if (body.data.description !== undefined) account.description = body.data.description;
      const party = db().parties.find((p) => p.accountId === account.id);
      if (party && body.data.name) party.name = body.data.name;
      save();
      return HttpResponse.json(
        toAccountDto(
          db(),
          account,
          totals(db(), company.id),
        ) satisfies ApiResponse<'PATCH /accounting/accounts/:id'>,
      );
    }),
  ),

  http.delete(
    apiUrl('/accounting/accounts/:id'),
    withMock(({ request, params }) => {
      const { company, error } = guard(request, write);
      if (error) return error;
      const state = db();
      const account = accountsOf(state, company.id).find((a) => a.id === String(params.id));
      if (!account) return errorResponse(404, 'NOT_FOUND', 'Account not found.');
      const used =
        account.system ||
        subtree(state, account).length > 1 ||
        state.vouchers.some((v) => v.lines.some((l) => l.accountId === account.id)) ||
        state.parties.some((p) => p.accountId === account.id) ||
        state.banks.some((b) => b.accountId === account.id);
      if (used) {
        return errorResponse(
          409,
          'ACCOUNT_IN_USE',
          'This account has entries, sub-accounts or is built in, so it cannot be deleted.',
        );
      }
      state.accounts = state.accounts.filter((a) => a.id !== account.id);
      save();
      return new HttpResponse(null, { status: 204 });
    }),
  ),

  /* ------------------------------------------------------------------ parties */

  http.get(
    apiUrl('/accounting/parties'),
    withMock(({ request }) => {
      const { company, error } = guard(request, read);
      if (error) return error;
      setup(company);
      const kind = new URL(request.url).searchParams.get('kind');
      const rows = db()
        .parties.filter((p) => p.companyId === company.id && (!kind || p.kind === kind))
        .sort((a, b) => a.name.localeCompare(b.name))
        .map((p) => toPartyDto(db(), p));
      return HttpResponse.json(rows satisfies ApiResponse<'GET /accounting/parties'>);
    }),
  ),

  http.post(
    apiUrl('/accounting/parties'),
    withMock(async ({ request }) => {
      const { user, company, error } = guard(request, write);
      if (error) return error;
      setup(company);
      const body = await readBody(request, partySchema);
      if (body.error) return body.error;
      const { kind, openingBalance, ...fields } = body.data;
      const parent = accountByTag(db(), company.id, kind === 'customer' ? 'debtors' : 'creditors');
      const account = addAccount(db(), parent, fields.name);
      const party: MockParty = {
        id: newId('pty'),
        companyId: company.id,
        kind,
        accountId: account.id,
        code: account.code,
        name: fields.name,
        contactPerson: fields.contactPerson ?? '',
        phone: fields.phone ?? '',
        email: fields.email ?? '',
        city: fields.city ?? '',
        address: fields.address ?? '',
        cnic: fields.cnic ?? '',
        ntn: fields.ntn ?? '',
        status: 'active',
      };
      db().parties.push(party);
      postOpening(company, account, openingBalance ?? 0, user.id, kind === 'supplier');
      save();
      return HttpResponse.json(
        toPartyDto(db(), party) satisfies ApiResponse<'POST /accounting/parties'>,
        {
          status: 201,
        },
      );
    }),
  ),

  http.patch(
    apiUrl('/accounting/parties/:id'),
    withMock(async ({ request, params }) => {
      const { company, error } = guard(request, write);
      if (error) return error;
      const body = await readBody(request, partyUpdateSchema);
      if (body.error) return body.error;
      const party = db().parties.find(
        (p) => p.id === String(params.id) && p.companyId === company.id,
      );
      if (!party) return errorResponse(404, 'NOT_FOUND', 'Party not found.');
      Object.assign(party, body.data);
      if (body.data.name) {
        const account = db().accounts.find((a) => a.id === party.accountId);
        if (account) account.name = body.data.name;
      }
      save();
      return HttpResponse.json(
        toPartyDto(db(), party) satisfies ApiResponse<'PATCH /accounting/parties/:id'>,
      );
    }),
  ),

  /* ------------------------------------------------------------------ banks */

  http.get(
    apiUrl('/accounting/banks'),
    withMock(({ request }) => {
      const { company, error } = guard(request, read);
      if (error) return error;
      setup(company);
      const rows = db()
        .banks.filter((b) => b.companyId === company.id)
        .map((b) => toBankDto(company.id, b));
      return HttpResponse.json(rows satisfies ApiResponse<'GET /accounting/banks'>);
    }),
  ),

  http.post(
    apiUrl('/accounting/banks'),
    withMock(async ({ request }) => {
      const { user, company, error } = guard(request, write);
      if (error) return error;
      setup(company);
      const body = await readBody(request, bankSchema);
      if (body.error) return body.error;
      const { openingBalance, ...fields } = body.data;
      const account = addAccount(db(), accountByTag(db(), company.id, 'banks'), fields.title);
      const bank = {
        id: newId('bnk'),
        companyId: company.id,
        accountId: account.id,
        title: fields.title,
        bankName: fields.bankName,
        accountNumber: fields.accountNumber,
        branch: fields.branch ?? '',
        kind: fields.kind,
      };
      db().banks.push(bank);
      postOpening(company, account, openingBalance ?? 0, user.id);
      save();
      return HttpResponse.json(
        toBankDto(company.id, bank) satisfies ApiResponse<'POST /accounting/banks'>,
        {
          status: 201,
        },
      );
    }),
  ),

  /* ------------------------------------------------------------------ vouchers */

  http.get(
    apiUrl('/accounting/vouchers'),
    withMock(({ request }) => {
      const { company, error } = guard(request, read);
      if (error) return error;
      setup(company);
      const url = new URL(request.url);
      const from = dateParam(request, 'from', '0000-01-01');
      const to = dateParam(request, 'to', '9999-12-31');
      if (!from || !to) return invalidRange();
      const type = url.searchParams.get('type');
      const q = (url.searchParams.get('q') ?? '').trim().toLowerCase();
      const rows = db()
        .vouchers.filter(
          (v) =>
            v.companyId === company.id &&
            v.date >= from &&
            v.date <= to &&
            (!type || v.type === type),
        )
        .map((v) => toVoucherDto(db(), v))
        .filter(
          (v) =>
            !q ||
            v.number.toLowerCase().includes(q) ||
            v.narration.toLowerCase().includes(q) ||
            v.reference.toLowerCase().includes(q) ||
            v.lines.some((l) => l.accountName.toLowerCase().includes(q)),
        )
        .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
      return HttpResponse.json(rows satisfies ApiResponse<'GET /accounting/vouchers'>);
    }),
  ),

  http.post(
    apiUrl('/accounting/vouchers'),
    withMock(async ({ request }) => {
      const { user, company, error } = guard(request, write);
      if (error) return error;
      setup(company);
      const body = await readBody(request, voucherSchema);
      if (body.error) return body.error;
      const lines = body.data.lines.filter((l) => l.debit > 0 || l.credit > 0);
      if (lines.some((l) => l.debit > 0 && l.credit > 0)) {
        return errorResponse(422, 'VALIDATION_ERROR', 'A line is either a debit or a credit.', {
          lines: 'A line is either a debit or a credit.',
        });
      }
      const debit = lines.reduce((s, l) => s + cents(l.debit), 0);
      const credit = lines.reduce((s, l) => s + cents(l.credit), 0);
      if (lines.length < 2 || debit === 0 || debit !== credit) {
        return errorResponse(422, 'UNBALANCED', 'Debits must equal credits.', {
          lines: 'Debits must equal credits.',
        });
      }
      const bad = lines.find((l) => !postingAccount(company.id, l.accountId));
      if (bad) {
        return errorResponse(422, 'GROUP_ACCOUNT', 'Post only to ledger accounts, not groups.', {
          lines: 'Post only to ledger accounts, not groups.',
        });
      }
      const voucher = postVoucher(db(), {
        companyId: company.id,
        type: body.data.type,
        date: body.data.date,
        narration: body.data.narration,
        reference: body.data.reference ?? '',
        lines: lines.map((l) => ({ ...l, memo: l.memo ?? '' })),
        source: 'manual',
        createdBy: user.id,
      });
      save();
      return HttpResponse.json(
        toVoucherDto(db(), voucher) satisfies ApiResponse<'POST /accounting/vouchers'>,
        { status: 201 },
      );
    }),
  ),

  http.post(
    apiUrl('/accounting/vouchers/import'),
    withMock(async ({ request }) => {
      const { user, company, error } = guard(request, write);
      if (error) return error;
      setup(company);
      const body = await readBody(request, importSchema);
      if (body.error) return body.error;
      const account = postingAccount(company.id, body.data.accountId);
      const counter = postingAccount(company.id, body.data.counterAccountId);
      if (!account || !counter || account.id === counter.id) {
        return errorResponse(422, 'VALIDATION_ERROR', 'Pick two different ledger accounts.', {
          counterAccountId: 'Pick two different ledger accounts.',
        });
      }
      const badRow = body.data.rows.findIndex(
        (r) => r.debit > 0 === r.credit > 0 || r.date > todayISO(),
      );
      if (badRow >= 0) {
        return errorResponse(
          422,
          'VALIDATION_ERROR',
          `Row ${badRow + 1}: needs either a debit or a credit, and a date that is not in the future.`,
          { rows: `Row ${badRow + 1} is invalid.` },
        );
      }
      const vouchers = body.data.rows.map((r) =>
        postVoucher(db(), {
          companyId: company.id,
          type: r.debit > 0 ? 'receipt' : 'payment',
          date: r.date,
          narration: r.narration || 'Imported entry',
          reference: 'Excel import',
          lines:
            r.debit > 0
              ? [
                  { accountId: account.id, debit: r.debit, credit: 0, memo: '' },
                  { accountId: counter.id, debit: 0, credit: r.debit, memo: '' },
                ]
              : [
                  { accountId: counter.id, debit: r.credit, credit: 0, memo: '' },
                  { accountId: account.id, debit: 0, credit: r.credit, memo: '' },
                ],
          source: 'import',
          createdBy: user.id,
        }),
      );
      save();
      return HttpResponse.json(
        {
          created: vouchers.length,
          vouchers: vouchers.map((v) => toVoucherDto(db(), v)),
        } satisfies ApiResponse<'POST /accounting/vouchers/import'>,
        { status: 201 },
      );
    }),
  ),

  http.get(
    apiUrl('/accounting/vouchers/:id'),
    withMock(({ request, params }) => {
      const { company, error } = guard(request, read);
      if (error) return error;
      const v = db().vouchers.find((x) => x.id === String(params.id) && x.companyId === company.id);
      if (!v) return errorResponse(404, 'NOT_FOUND', 'Voucher not found.');
      return HttpResponse.json(
        toVoucherDto(db(), v) satisfies ApiResponse<'GET /accounting/vouchers/:id'>,
      );
    }),
  ),

  http.post(
    apiUrl('/accounting/vouchers/:id/reverse'),
    withMock(({ request, params }) => {
      const { user, company, error } = guard(request, write);
      if (error) return error;
      const v = db().vouchers.find((x) => x.id === String(params.id) && x.companyId === company.id);
      if (!v) return errorResponse(404, 'NOT_FOUND', 'Voucher not found.');
      if (v.reversedBy || v.reversalOf) {
        return errorResponse(409, 'ALREADY_REVERSED', 'This voucher is already reversed.');
      }
      const reversal = postVoucher(db(), {
        companyId: company.id,
        type: 'journal',
        date: todayISO(),
        narration: `Reversal of ${v.number}: ${v.narration}`,
        reference: v.number,
        lines: v.lines.map((l) => ({ ...l, debit: l.credit, credit: l.debit })),
        source: 'reversal',
        reversalOf: v.id,
        createdBy: user.id,
      });
      v.reversedBy = reversal.id;
      save();
      return HttpResponse.json(
        toVoucherDto(db(), reversal) satisfies ApiResponse<'POST /accounting/vouchers/:id/reverse'>,
        { status: 201 },
      );
    }),
  ),

  /* ------------------------------------------------------------------ reports */

  http.get(
    apiUrl('/accounting/ledger'),
    withMock(({ request }) => {
      const { company, error } = guard(request, read);
      if (error) return error;
      setup(company);
      const range = rangeParams(request);
      if (!range) return invalidRange();
      const id = new URL(request.url).searchParams.get('accountId') ?? '';
      const account = accountsOf(db(), company.id).find((a) => a.id === id);
      if (!account) return errorResponse(404, 'NOT_FOUND', 'Account not found.');
      return HttpResponse.json(
        ledger(db(), account, range.from, range.to) satisfies ApiResponse<'GET /accounting/ledger'>,
      );
    }),
  ),

  http.get(
    apiUrl('/accounting/trial-balance'),
    withMock(({ request }) => {
      const { company, error } = guard(request, read);
      if (error) return error;
      setup(company);
      const asOf = dateParam(request, 'asOf', todayISO());
      if (!asOf) return invalidRange();
      return HttpResponse.json(
        trialBalance(db(), company.id, asOf) satisfies ApiResponse<'GET /accounting/trial-balance'>,
      );
    }),
  ),

  http.get(
    apiUrl('/accounting/statements'),
    withMock(({ request }) => {
      const { company, error } = guard(request, read);
      if (error) return error;
      setup(company);
      const range = rangeParams(request);
      if (!range) return invalidRange();
      return HttpResponse.json(
        statements(
          db(),
          company.id,
          range.from,
          range.to,
        ) satisfies ApiResponse<'GET /accounting/statements'>,
      );
    }),
  ),

  http.get(
    apiUrl('/accounting/outstanding'),
    withMock(({ request }) => {
      const { company, error } = guard(request, read);
      if (error) return error;
      setup(company);
      const kind =
        new URL(request.url).searchParams.get('kind') === 'supplier' ? 'supplier' : 'customer';
      return HttpResponse.json(
        outstanding(db(), company.id, kind) satisfies ApiResponse<'GET /accounting/outstanding'>,
      );
    }),
  ),
];
