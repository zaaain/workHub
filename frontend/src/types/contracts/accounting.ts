/*
 * WorkHub API contracts — KEEP IDENTICAL in both projects:
 *   frontend/src/types/contracts/  <->  backend/src/common/contracts/
 * Change both in the same piece of work and bump CONTRACTS_VERSION (version.ts).
 * Long term the backend publishes an OpenAPI spec and the frontend generates these types from it.
 */

/*
 * Double-entry accounting. Every voucher's debits equal its credits. Amounts are PKR with up to
 * 2 decimals. An account's `balance` is shown in its normal direction: debit-positive for assets
 * and expenses, credit-positive for liabilities, equity and income.
 */

export const ACCOUNT_TYPES = ['asset', 'liability', 'equity', 'income', 'expense'] as const;
export type AccountType = (typeof ACCOUNT_TYPES)[number];

/** Debit-normal types; the others are credit-normal. */
export const DEBIT_NORMAL_TYPES: readonly AccountType[] = ['asset', 'expense'];

export interface AccountDto {
  id: string;
  /** Hierarchical: `01` → `0101` → `010101` → `0101010001`. */
  code: string;
  name: string;
  type: AccountType;
  parentId: string | null;
  /** Group accounts hold other accounts and cannot be posted to. */
  isGroup: boolean;
  /** Built-in accounts (cash, bank, debtors, …) cannot be renamed or deleted. */
  system: boolean;
  /** Including every descendant, in the normal direction. */
  balance: number;
  description: string;
}

export interface CreateAccountRequestDto {
  parentId: string;
  name: string;
  isGroup: boolean;
  description?: string;
}

export interface UpdateAccountRequestDto {
  name?: string;
  description?: string;
}

// ---------------------------------------------------------------- parties (customers / suppliers)

export const PARTY_KINDS = ['customer', 'supplier'] as const;
export type PartyKind = (typeof PARTY_KINDS)[number];

export interface PartyDto {
  id: string;
  kind: PartyKind;
  /** The party's own ledger account (under Debtors / Creditors). */
  accountId: string;
  code: string;
  name: string;
  contactPerson: string;
  phone: string;
  email: string;
  city: string;
  address: string;
  cnic: string;
  ntn: string;
  status: 'active' | 'inactive';
  /** What they owe us (customer) / we owe them (supplier). */
  balance: number;
  /** ISO date of the last voucher, or null. */
  lastActivity: string | null;
}

export interface CreatePartyRequestDto {
  kind: PartyKind;
  name: string;
  contactPerson?: string;
  phone?: string;
  email?: string;
  city?: string;
  address?: string;
  cnic?: string;
  ntn?: string;
  /** Posted as an opening-balance voucher. */
  openingBalance?: number;
}

export type UpdatePartyRequestDto = Partial<
  Omit<CreatePartyRequestDto, 'kind' | 'openingBalance'>
> & { status?: 'active' | 'inactive' };

// ---------------------------------------------------------------- banks

export const BANK_ACCOUNT_KINDS = ['current', 'savings', 'merchant'] as const;
export type BankAccountKind = (typeof BANK_ACCOUNT_KINDS)[number];

export interface BankDto {
  id: string;
  accountId: string;
  code: string;
  title: string;
  bankName: string;
  accountNumber: string;
  branch: string;
  kind: BankAccountKind;
  balance: number;
}

export interface CreateBankRequestDto {
  title: string;
  bankName: string;
  accountNumber: string;
  branch?: string;
  kind: BankAccountKind;
  openingBalance?: number;
}

// ---------------------------------------------------------------- vouchers

/** Journal (JV), payment (PV), receipt (RV). */
export const VOUCHER_TYPES = ['journal', 'payment', 'receipt'] as const;
export type VoucherType = (typeof VOUCHER_TYPES)[number];

export const VOUCHER_SOURCES = ['manual', 'import', 'payroll', 'opening', 'reversal'] as const;
export type VoucherSource = (typeof VOUCHER_SOURCES)[number];

export interface VoucherLineDto {
  accountId: string;
  accountCode: string;
  accountName: string;
  debit: number;
  credit: number;
  memo: string;
}

export interface VoucherDto {
  id: string;
  /** `JV-0001`, `PV-0001`, `RV-0001`. */
  number: string;
  type: VoucherType;
  /** ISO date (YYYY-MM-DD). */
  date: string;
  narration: string;
  reference: string;
  lines: VoucherLineDto[];
  /** Sum of debits (= sum of credits). */
  total: number;
  source: VoucherSource;
  /** Id of the voucher this one reverses, or that reversed this one. */
  reversalOf: string | null;
  reversedBy: string | null;
  createdBy: string;
  /** ISO date-time. */
  createdAt: string;
}

export interface CreateVoucherRequestDto {
  type: VoucherType;
  date: string;
  narration: string;
  reference?: string;
  lines: { accountId: string; debit: number; credit: number; memo?: string }[];
}

/** Bank/cash statement import (rows parsed from Excel by the client). */
export interface ImportVouchersRequestDto {
  /** The cash or bank account the statement belongs to. */
  accountId: string;
  /** The other side of every row (e.g. Suspense, Sales, an expense account). */
  counterAccountId: string;
  rows: { date: string; narration: string; debit: number; credit: number }[];
}

export const IMPORT_MAX_ROWS = 500;

export interface ImportVouchersResponseDto {
  created: number;
  vouchers: VoucherDto[];
}

// ---------------------------------------------------------------- reports

export interface LedgerEntryDto {
  date: string;
  voucherId: string;
  voucherNumber: string;
  narration: string;
  debit: number;
  credit: number;
  /** Running balance in the account's normal direction. */
  balance: number;
}

export interface LedgerDto {
  account: AccountDto;
  from: string;
  to: string;
  opening: number;
  closing: number;
  totalDebit: number;
  totalCredit: number;
  entries: LedgerEntryDto[];
}

export interface TrialBalanceDto {
  asOf: string;
  rows: {
    accountId: string;
    code: string;
    name: string;
    type: AccountType;
    debit: number;
    credit: number;
  }[];
  totalDebit: number;
  totalCredit: number;
}

export interface StatementLineDto {
  accountId: string;
  code: string;
  name: string;
  amount: number;
}

export interface FinancialStatementsDto {
  from: string;
  to: string;
  income: StatementLineDto[];
  expenses: StatementLineDto[];
  totalIncome: number;
  totalExpenses: number;
  netProfit: number;
  /** Balance sheet as of `to`. Equity includes current-year profit. */
  assets: StatementLineDto[];
  liabilities: StatementLineDto[];
  equity: StatementLineDto[];
  totalAssets: number;
  totalLiabilities: number;
  totalEquity: number;
}

export interface OutstandingRowDto {
  partyId: string;
  code: string;
  name: string;
  phone: string;
  balance: number;
  /** Ageing of the balance by voucher date. */
  current: number;
  days31to60: number;
  days61to90: number;
  over90: number;
  lastActivity: string | null;
}

export interface AccountingDashboardDto {
  debtors: number;
  creditors: number;
  cashInHand: number;
  cashAtBank: number;
  /** This month. */
  income: number;
  expenses: number;
  /** Cash + bank balance at the end of each of the last 8 weeks (oldest first). */
  cashFlow: { date: string; balance: number }[];
  /** Last 12 months, oldest first. */
  incomeExpense: { period: string; income: number; expense: number }[];
  /** This year's expenses by expense account (largest first). */
  expenseBreakdown: { name: string; amount: number }[];
  /** Top-level balances: assets, liabilities, equity. */
  position: {
    assets: StatementLineDto[];
    liabilities: StatementLineDto[];
    equity: StatementLineDto[];
  };
}
