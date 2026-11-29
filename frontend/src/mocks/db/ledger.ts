import {
  DEBIT_NORMAL_TYPES,
  type AccountDto,
  type AccountType,
  type AccountingDashboardDto,
  type FinancialStatementsDto,
  type LedgerDto,
  type OutstandingRowDto,
  type PartyDto,
  type StatementLineDto,
  type TrialBalanceDto,
  type VoucherDto,
  type VoucherType,
} from '@/types/contracts';
import { addDays, addMonths, monthOf, todayISO } from '@/utils/date';

import type { MockAccount, MockCompany, MockDb, MockParty, MockVoucher } from './types';

/* ------------------------------------------------------------------------------------------ */
/* Chart of accounts template                                                                  */
/* ------------------------------------------------------------------------------------------ */

type Tpl = [code: string, name: string, group: boolean, tag?: string];

const TEMPLATE: Record<AccountType, Tpl[]> = {
  asset: [
    ['01', 'Assets', true],
    ['0101', 'Current Assets', true],
    ['010101', 'Cash In Hand', false, 'cash'],
    ['010102', 'Cash At Bank', true, 'banks'],
    ['010103', 'Investment', false],
    ['010104', 'Account Receivable/Debtors', true, 'debtors'],
    ['010105', 'Bills/Notes Receivable', false],
    ['010106', 'Stock In Trade/Inventory', false, 'inventory'],
    ['010107', 'Withholding Tax', false],
    ['010108', 'Advances To Staff', false],
    ['010109', 'Security Deposit', false],
    ['0102', 'Fixed Assets', true],
    ['010201', 'Furniture & Fixtures', false],
    ['010202', 'Computers & Equipment', false],
    ['010203', 'Vehicles', false],
  ],
  liability: [
    ['02', 'Liabilities', true],
    ['0201', 'Current Liabilities', true],
    ['020101', 'Accounts Payable/Creditors', true, 'creditors'],
    ['020102', 'Salaries Payable', false, 'salaries_payable'],
    ['020103', 'Taxes Payable', false, 'tax_payable'],
    ['020104', 'Suspense Account', false, 'suspense'],
    ['0202', 'Long-term Loans', false],
  ],
  equity: [
    ['03', 'Equity', true],
    ['0301', "Owner's Capital", false, 'capital'],
    ['0302', 'Shareholders', true, 'shareholders'],
    ['0303', 'Retained Earnings', false, 'retained'],
    ['0304', 'Opening Balance Equity', false, 'opening'],
  ],
  income: [
    ['04', 'Income', true],
    ['0401', 'Sales Revenue', false, 'sales'],
    ['0402', 'Service Revenue', false, 'services'],
    ['0403', 'Other Income', false],
  ],
  expense: [
    ['05', 'Expenses', true],
    ['0501', 'Cost of Goods Sold', false, 'cogs'],
    ['0502', 'Salaries & Wages', false, 'salaries'],
    ['0503', 'Rent', false, 'rent'],
    ['0504', 'Utilities', false, 'utilities'],
    ['0505', 'Selling Expenses', false, 'selling'],
    ['0506', 'Administrative Expenses', false, 'admin'],
    ['0507', 'Freight Expenses', false],
    ['0508', 'Bank Charges', false, 'bank_charges'],
    ['0509', 'Other Expenses', false],
  ],
};

/** Create the standard chart of accounts for a company (once). */
export function ensureChart(db: MockDb, company: MockCompany): void {
  if (db.accounts.some((a) => a.companyId === company.id)) return;
  for (const [type, rows] of Object.entries(TEMPLATE) as [AccountType, Tpl[]][]) {
    for (const [code, name, isGroup, tag] of rows) {
      const parentCode = code.length > 2 ? code.slice(0, code.length - 2) : null;
      const parent = parentCode
        ? db.accounts.find((a) => a.companyId === company.id && a.code === parentCode)
        : undefined;
      db.accounts.push({
        id: `acc_${company.id}_${code}`,
        companyId: company.id,
        code,
        name,
        type,
        parentId: parent?.id ?? null,
        isGroup,
        system: true,
        ...(tag ? { tag } : {}),
        description: '',
      });
    }
  }
}

export function accountsOf(db: MockDb, companyId: string): MockAccount[] {
  return db.accounts.filter((a) => a.companyId === companyId);
}

export function accountByTag(db: MockDb, companyId: string, tag: string): MockAccount {
  const found = db.accounts.find((a) => a.companyId === companyId && a.tag === tag);
  if (!found) throw new Error(`No ${tag} account for ${companyId}`);
  return found;
}

/** Next child code: 2 digits under the first levels, 4 digits under a 6-digit group. */
export function nextChildCode(db: MockDb, parent: MockAccount): string {
  const width = parent.code.length >= 6 ? 4 : 2;
  const siblings = db.accounts.filter((a) => a.parentId === parent.id);
  const max = siblings.reduce(
    (m, a) => Math.max(m, Number(a.code.slice(parent.code.length)) || 0),
    0,
  );
  return `${parent.code}${String(max + 1).padStart(width, '0')}`;
}

/** Create a posting account under `parent` (used for parties, banks, shareholders). */
export function addAccount(
  db: MockDb,
  parent: MockAccount,
  name: string,
  { isGroup = false, description = '' }: { isGroup?: boolean; description?: string } = {},
): MockAccount {
  const code = nextChildCode(db, parent);
  const account: MockAccount = {
    id: `acc_${parent.companyId}_${code}`,
    companyId: parent.companyId,
    code,
    name,
    type: parent.type,
    parentId: parent.id,
    isGroup,
    system: false,
    description,
  };
  db.accounts.push(account);
  return account;
}

/* ------------------------------------------------------------------------------------------ */
/* Balances                                                                                    */
/* ------------------------------------------------------------------------------------------ */

const round2 = (n: number) => Math.round(n * 100) / 100;

export const isDebitNormal = (type: AccountType) => DEBIT_NORMAL_TYPES.includes(type);

/** Signed in the account's normal direction. */
export function normal(type: AccountType, debit: number, credit: number): number {
  return round2(isDebitNormal(type) ? debit - credit : credit - debit);
}

interface Range {
  from?: string;
  to?: string;
}

function inRange(v: MockVoucher, { from, to }: Range): boolean {
  return (!from || v.date >= from) && (!to || v.date <= to);
}

export function vouchersOf(db: MockDb, companyId: string, range: Range = {}): MockVoucher[] {
  return db.vouchers.filter((v) => v.companyId === companyId && inRange(v, range));
}

/** Debit and credit totals per posting account. */
export function totals(db: MockDb, companyId: string, range: Range = {}) {
  const map = new Map<string, { debit: number; credit: number }>();
  for (const v of vouchersOf(db, companyId, range)) {
    for (const l of v.lines) {
      const t = map.get(l.accountId) ?? { debit: 0, credit: 0 };
      t.debit += l.debit;
      t.credit += l.credit;
      map.set(l.accountId, t);
    }
  }
  return map;
}

/** Descendants of an account including itself. */
export function subtree(db: MockDb, account: MockAccount): MockAccount[] {
  const out = [account];
  // `out` grows while we walk it (breadth-first).
  for (const current of out) out.push(...db.accounts.filter((a) => a.parentId === current.id));
  return out;
}

export function balanceOf(
  db: MockDb,
  account: MockAccount,
  sums: Map<string, { debit: number; credit: number }>,
): number {
  let debit = 0;
  let credit = 0;
  for (const a of subtree(db, account)) {
    const t = sums.get(a.id);
    if (t) {
      debit += t.debit;
      credit += t.credit;
    }
  }
  return normal(account.type, debit, credit);
}

export function toAccountDto(
  db: MockDb,
  account: MockAccount,
  sums: Map<string, { debit: number; credit: number }>,
): AccountDto {
  return {
    id: account.id,
    code: account.code,
    name: account.name,
    type: account.type,
    parentId: account.parentId,
    isGroup: account.isGroup,
    system: account.system,
    balance: balanceOf(db, account, sums),
    description: account.description,
  };
}

/* ------------------------------------------------------------------------------------------ */
/* Vouchers                                                                                    */
/* ------------------------------------------------------------------------------------------ */

const PREFIX: Record<VoucherType, string> = { journal: 'JV', payment: 'PV', receipt: 'RV' };

export function nextVoucherNumber(db: MockDb, companyId: string, type: VoucherType): string {
  const n = db.vouchers.filter((v) => v.companyId === companyId && v.type === type).length + 1;
  return `${PREFIX[type]}-${String(n).padStart(4, '0')}`;
}

export function postVoucher(
  db: MockDb,
  input: Omit<MockVoucher, 'id' | 'number' | 'reversalOf' | 'reversedBy' | 'createdAt'> &
    Partial<Pick<MockVoucher, 'reversalOf' | 'createdAt'>>,
): MockVoucher {
  const number = nextVoucherNumber(db, input.companyId, input.type);
  const voucher: MockVoucher = {
    reversalOf: null,
    reversedBy: null,
    createdAt: new Date().toISOString(),
    ...input,
    id: `vch_${input.companyId}_${number}`,
    number,
    lines: input.lines.map((l) => ({ ...l, debit: round2(l.debit), credit: round2(l.credit) })),
  };
  db.vouchers.push(voucher);
  return voucher;
}

export function toVoucherDto(db: MockDb, v: MockVoucher): VoucherDto {
  return {
    id: v.id,
    number: v.number,
    type: v.type,
    date: v.date,
    narration: v.narration,
    reference: v.reference,
    lines: v.lines.map((l) => {
      const acc = db.accounts.find((a) => a.id === l.accountId);
      return {
        ...l,
        accountCode: acc?.code ?? '',
        accountName: acc?.name ?? '—',
      };
    }),
    total: round2(v.lines.reduce((s, l) => s + l.debit, 0)),
    source: v.source,
    reversalOf: v.reversalOf,
    reversedBy: v.reversedBy,
    createdBy: db.users.find((u) => u.id === v.createdBy)?.name ?? '—',
    createdAt: v.createdAt,
  };
}

/* ------------------------------------------------------------------------------------------ */
/* Parties                                                                                     */
/* ------------------------------------------------------------------------------------------ */

export function lastActivity(db: MockDb, accountId: string): string | null {
  let last: string | null = null;
  for (const v of db.vouchers) {
    if (v.lines.some((l) => l.accountId === accountId) && (!last || v.date > last)) last = v.date;
  }
  return last;
}

export function toPartyDto(db: MockDb, party: MockParty): PartyDto {
  const account = db.accounts.find((a) => a.id === party.accountId);
  const sums = totals(db, party.companyId);
  const { companyId: _c, ...rest } = party;
  return {
    ...rest,
    code: account?.code ?? party.code,
    balance: account ? balanceOf(db, account, sums) : 0,
    lastActivity: lastActivity(db, party.accountId),
  };
}

/* ------------------------------------------------------------------------------------------ */
/* Reports                                                                                     */
/* ------------------------------------------------------------------------------------------ */

export function ledger(db: MockDb, account: MockAccount, from: string, to: string): LedgerDto {
  const ids = new Set(subtree(db, account).map((a) => a.id));
  const before = totals(db, account.companyId, { to: addDays(from, -1) });
  const opening = balanceOf(db, account, before);
  let running = opening;
  let totalDebit = 0;
  let totalCredit = 0;
  const entries = vouchersOf(db, account.companyId, { from, to })
    .filter((v) => v.lines.some((l) => ids.has(l.accountId)))
    .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt))
    .map((v) => {
      const lines = v.lines.filter((l) => ids.has(l.accountId));
      const debit = round2(lines.reduce((s, l) => s + l.debit, 0));
      const credit = round2(lines.reduce((s, l) => s + l.credit, 0));
      totalDebit += debit;
      totalCredit += credit;
      running = round2(running + normal(account.type, debit, credit));
      return {
        date: v.date,
        voucherId: v.id,
        voucherNumber: v.number,
        narration: lines.find((l) => l.memo)?.memo ?? v.narration,
        debit,
        credit,
        balance: running,
      };
    });
  return {
    account: toAccountDto(db, account, totals(db, account.companyId, { to })),
    from,
    to,
    opening,
    closing: running,
    totalDebit: round2(totalDebit),
    totalCredit: round2(totalCredit),
    entries,
  };
}

export function trialBalance(db: MockDb, companyId: string, asOf: string): TrialBalanceDto {
  const sums = totals(db, companyId, { to: asOf });
  const rows = accountsOf(db, companyId)
    .filter((a) => !a.isGroup)
    .map((a) => {
      const t = sums.get(a.id) ?? { debit: 0, credit: 0 };
      const net = round2(t.debit - t.credit);
      return {
        accountId: a.id,
        code: a.code,
        name: a.name,
        type: a.type,
        debit: net > 0 ? net : 0,
        credit: net < 0 ? -net : 0,
      };
    })
    .filter((r) => r.debit !== 0 || r.credit !== 0)
    .sort((a, b) => a.code.localeCompare(b.code));
  return {
    asOf,
    rows,
    totalDebit: round2(rows.reduce((s, r) => s + r.debit, 0)),
    totalCredit: round2(rows.reduce((s, r) => s + r.credit, 0)),
  };
}

function lines(
  db: MockDb,
  companyId: string,
  type: AccountType,
  sums: Map<string, { debit: number; credit: number }>,
  depth: number,
): StatementLineDto[] {
  return accountsOf(db, companyId)
    .filter((a) => a.type === type && a.code.length === depth)
    .map((a) => ({ accountId: a.id, code: a.code, name: a.name, amount: balanceOf(db, a, sums) }))
    .filter((l) => l.amount !== 0)
    .sort((a, b) => a.code.localeCompare(b.code));
}

const sum = (ls: StatementLineDto[]) => round2(ls.reduce((s, l) => s + l.amount, 0));

export function statements(
  db: MockDb,
  companyId: string,
  from: string,
  to: string,
): FinancialStatementsDto {
  const period = totals(db, companyId, { from, to });
  const income = lines(db, companyId, 'income', period, 4);
  const expenses = lines(db, companyId, 'expense', period, 4);
  const totalIncome = sum(income);
  const totalExpenses = sum(expenses);

  const all = totals(db, companyId, { to });
  const assets = lines(db, companyId, 'asset', all, 6);
  const liabilities = lines(db, companyId, 'liability', all, 6).concat(
    lines(db, companyId, 'liability', all, 4).filter((l) => !l.code.startsWith('0201')),
  );
  // Undistributed profit to date sits in equity until it is closed into retained earnings.
  const profitToDate = round2(
    sum(lines(db, companyId, 'income', all, 4)) - sum(lines(db, companyId, 'expense', all, 4)),
  );
  const equity = lines(db, companyId, 'equity', all, 4);
  if (profitToDate !== 0) {
    equity.push({ accountId: 'profit', code: '', name: 'Profit to date', amount: profitToDate });
  }
  return {
    from,
    to,
    income,
    expenses,
    totalIncome,
    totalExpenses,
    netProfit: round2(totalIncome - totalExpenses),
    assets,
    liabilities: liabilities.sort((a, b) => a.code.localeCompare(b.code)),
    equity,
    totalAssets: sum(assets),
    totalLiabilities: sum(liabilities),
    totalEquity: sum(equity),
  };
}

/** Balance per party aged by the dates of the entries that built it (newest first). */
export function outstanding(
  db: MockDb,
  companyId: string,
  kind: MockParty['kind'],
  today: string = todayISO(),
): OutstandingRowDto[] {
  return db.parties
    .filter((p) => p.companyId === companyId && p.kind === kind)
    .map((p) => {
      const dto = toPartyDto(db, p);
      const buckets = { current: 0, days31to60: 0, days61to90: 0, over90: 0 };
      let left = dto.balance;
      // Entries that increase the balance: debits for customers, credits for suppliers.
      const increases = vouchersOf(db, companyId)
        .flatMap((v) =>
          v.lines
            .filter((l) => l.accountId === p.accountId)
            .map((l) => ({ date: v.date, amount: kind === 'customer' ? l.debit : l.credit })),
        )
        .filter((e) => e.amount > 0)
        .sort((a, b) => b.date.localeCompare(a.date));
      for (const e of increases) {
        if (left <= 0) break;
        const part = Math.min(left, e.amount);
        const age = (Date.parse(today) - Date.parse(e.date)) / 86400000;
        if (age <= 30) buckets.current += part;
        else if (age <= 60) buckets.days31to60 += part;
        else if (age <= 90) buckets.days61to90 += part;
        else buckets.over90 += part;
        left -= part;
      }
      if (left > 0) buckets.over90 += left;
      return {
        partyId: p.id,
        code: dto.code,
        name: dto.name,
        phone: dto.phone,
        balance: dto.balance,
        current: round2(buckets.current),
        days31to60: round2(buckets.days31to60),
        days61to90: round2(buckets.days61to90),
        over90: round2(buckets.over90),
        lastActivity: dto.lastActivity,
      };
    })
    .filter((r) => r.balance !== 0)
    .sort((a, b) => b.balance - a.balance);
}

export function accountingDashboard(
  db: MockDb,
  company: MockCompany,
  today: string = todayISO(),
): AccountingDashboardDto {
  const id = company.id;
  const all = totals(db, id, { to: today });
  const bal = (tag: string) => balanceOf(db, accountByTag(db, id, tag), all);
  const month = monthOf(today);
  const thisMonth = totals(db, id, { from: `${month}-01`, to: today });
  const root = (code: string) => accountsOf(db, id).find((a) => a.code === code);
  const income = root('04');
  const expense = root('05');

  const cashFlow = Array.from({ length: 8 }, (_, k) => {
    const date = addDays(today, (k - 7) * 7);
    const upTo = totals(db, id, { to: date });
    return {
      date,
      balance: round2(
        balanceOf(db, accountByTag(db, id, 'cash'), upTo) +
          balanceOf(db, accountByTag(db, id, 'banks'), upTo),
      ),
    };
  });

  const incomeExpense = Array.from({ length: 12 }, (_, k) => {
    const period = addMonths(month, k - 11);
    const t = totals(db, id, {
      from: `${period}-01`,
      to: addDays(`${addMonths(period, 1)}-01`, -1),
    });
    return {
      period,
      income: income ? balanceOf(db, income, t) : 0,
      expense: expense ? balanceOf(db, expense, t) : 0,
    };
  });

  const year = totals(db, id, { from: `${today.slice(0, 4)}-01-01`, to: today });
  const expenseBreakdown = accountsOf(db, id)
    .filter((a) => a.type === 'expense' && !a.isGroup)
    .map((a) => ({ name: a.name, amount: balanceOf(db, a, year) }))
    .filter((e) => e.amount > 0)
    .sort((a, b) => b.amount - a.amount);

  const st = statements(db, id, `${today.slice(0, 4)}-01-01`, today);
  return {
    debtors: bal('debtors'),
    creditors: bal('creditors'),
    cashInHand: bal('cash'),
    cashAtBank: bal('banks'),
    income: income ? balanceOf(db, income, thisMonth) : 0,
    expenses: expense ? balanceOf(db, expense, thisMonth) : 0,
    cashFlow,
    incomeExpense,
    expenseBreakdown,
    position: { assets: st.assets, liabilities: st.liabilities, equity: st.equity },
  };
}
