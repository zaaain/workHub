import { isModuleActive } from '@/types/contracts';
import { addDays, addMonths, monthOf } from '@/utils/date';

import { accountByTag, addAccount, balanceOf, ensureChart, postVoucher, totals } from './ledger';

import type { MockAccount, MockDb, MockParty } from './types';

const CUSTOMERS: [string, string, string][] = [
  ['Indus Telecom', 'Kamran Shah', 'Karachi'],
  ['Hafeez Motors', 'Hafeez Ullah', 'Lahore'],
  ['Crescent Textiles', 'Naveed Akhtar', 'Faisalabad'],
  ['Margalla Foods', 'Ayesha Siddiqui', 'Islamabad'],
  ['Sapphire Insurance', 'Rehan Qadir', 'Karachi'],
  ['Ravi Electronics', 'Imtiaz Butt', 'Lahore'],
  ['Khyber Logistics', 'Gul Khan', 'Peshawar'],
  ['Sindh Agro Traders', 'Mumtaz Ali', 'Hyderabad'],
];

const SUPPLIERS: [string, string, string][] = [
  ['NetLink Internet', 'Sohail Ahmed', 'Karachi'],
  ['K-Electric', 'Billing Desk', 'Karachi'],
  ['Office Hub Stationers', 'Bilal Qureshi', 'Karachi'],
  ['TeleSoft Headsets', 'Junaid Iqbal', 'Lahore'],
  ['Clean & Co Services', 'Shazia Parveen', 'Karachi'],
  ['Prime Properties', 'Asif Raza', 'Karachi'],
];

function pick<T>(list: readonly T[], i: number): T {
  const item = list[i];
  if (item === undefined) throw new Error(`seed: missing item ${i}`);
  return item;
}

/** Deterministic 0..1 from a string. */
function rand(key: string): number {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619);
  return (Math.abs(h) % 1000) / 1000;
}

export function seedAccounting(db: MockDb, today: string): void {
  for (const company of db.companies) {
    if (isModuleActive('accounting', company.enabledModules)) ensureChart(db, company);
  }
  const acme = db.companies.find((c) => c.id === 'cmp_acme');
  if (!acme) return;
  const id = acme.id;
  const by = 'usr_acme_acc';
  const tag = (t: string) => accountByTag(db, id, t);
  const code = (c: string): MockAccount => {
    const a = db.accounts.find((x) => x.companyId === id && x.code === c);
    if (!a) throw new Error(`seed: no account ${c}`);
    return a;
  };

  // Banks
  const banks = (
    [
      ['MCB Business Account', 'MCB Bank', '0012-4455667788', 'Clifton', 'current'],
      ['Meezan Current', 'Meezan Bank', '0103-0101234567', 'Shahrah-e-Faisal', 'current'],
      ['UBL Merchant', 'United Bank Ltd', '2211-998877', 'I.I. Chundrigar', 'merchant'],
    ] as const
  ).map(([title, bankName, accountNumber, branch, kind], i) => {
    const account = addAccount(db, tag('banks'), title);
    db.banks.push({
      id: `bnk_${id}_${i + 1}`,
      companyId: id,
      accountId: account.id,
      title,
      bankName,
      accountNumber,
      branch,
      kind,
    });
    return account;
  });
  const [mcb, meezan, ubl] = banks as [MockAccount, MockAccount, MockAccount];

  const party = (
    kind: MockParty['kind'],
    [name, contact, city]: [string, string, string],
    i: number,
  ) => {
    const account = addAccount(db, tag(kind === 'customer' ? 'debtors' : 'creditors'), name);
    const p: MockParty = {
      id: `pty_${id}_${kind}_${i + 1}`,
      companyId: id,
      kind,
      accountId: account.id,
      code: account.code,
      name,
      contactPerson: contact,
      phone: `+92 3${String(10 + i)} ${String(1234567 + i * 7331).slice(0, 7)}`,
      email: `${name.toLowerCase().replace(/[^a-z]+/g, '.')}@example.pk`.replace('.@', '@'),
      city,
      address: `${city}, Pakistan`,
      cnic: '',
      ntn: kind === 'customer' ? `${4200000 + i * 311}-${i}` : '',
      status: 'active',
    };
    db.parties.push(p);
    return account;
  };
  const customers = CUSTOMERS.map((c, i) => party('customer', c, i));
  const suppliers = SUPPLIERS.map((s, i) => party('supplier', s, i));
  const shareholders = [
    addAccount(db, tag('shareholders'), 'Kashif Mehmood'),
    addAccount(db, tag('shareholders'), 'Ayesha Khan'),
  ];

  const thisMonth = monthOf(today);
  const start = `${addMonths(thisMonth, -11)}-01`;
  const L = (account: MockAccount, debit: number, credit: number, memo = '') => ({
    accountId: account.id,
    debit,
    credit,
    memo,
  });
  const post = (
    type: 'journal' | 'payment' | 'receipt',
    date: string,
    narration: string,
    lines: ReturnType<typeof L>[],
    reference = '',
  ) => {
    if (date > today) return;
    postVoucher(db, {
      companyId: id,
      type,
      date,
      narration,
      reference,
      lines,
      source: 'manual',
      createdBy: by,
      createdAt: `${date}T10:00:00.000Z`,
    });
  };

  // Opening balances
  post('journal', start, 'Opening balances', [
    L(mcb, 6_500_000, 0),
    L(meezan, 1_500_000, 0),
    L(tag('cash'), 250_000, 0),
    L(code('010201'), 650_000, 0),
    L(code('010202'), 1_800_000, 0),
    L(code('010109'), 300_000, 0),
    L(tag('capital'), 0, 10_000_000),
    L(pick(shareholders, 0), 0, 600_000),
    L(pick(shareholders, 1), 0, 400_000),
  ]);

  for (let k = -11; k <= 0; k++) {
    const period = addMonths(thisMonth, k);
    const day = (d: number) => `${period}-${String(d).padStart(2, '0')}`;
    const growth = 1 + (k + 11) * 0.03;

    // Services billed to customers (monthly retainers), received ~25 days later.
    customers.forEach((c, i) => {
      const amount =
        Math.round(((280_000 + rand(`${period}${i}`) * 400_000) * growth) / 1000) * 1000;
      const invoiceDate = day(3 + i);
      post(
        'journal',
        invoiceDate,
        `Call centre services ${period}`,
        [L(c, amount, 0, `Invoice ${period}-${i + 1}`), L(tag('services'), 0, amount)],
        `INV-${period.replace('-', '')}-${i + 1}`,
      );
      // Most customers pay in full; a few pay partly or late.
      const share = i % 4 === 3 ? 0.6 : i % 5 === 1 ? 0.85 : 1;
      const paid = Math.round(amount * share);
      const bank = i % 2 === 0 ? mcb : ubl;
      post('receipt', addDays(invoiceDate, 24), `Received from customer`, [
        L(bank, paid, 0),
        L(c, 0, paid, `Payment against ${period}-${i + 1}`),
      ]);
    });

    // Rent, utilities, internet, supplies, cleaning — billed by suppliers, then paid.
    const bills: [MockAccount, MockAccount, number, string][] = [
      [pick(suppliers, 5), tag('rent'), 450_000, 'Office rent'],
      [
        pick(suppliers, 1),
        tag('utilities'),
        120_000 + rand(`ke${period}`) * 90_000,
        'Electricity bill',
      ],
      [pick(suppliers, 0), tag('utilities'), 85_000, 'Internet & phone lines'],
      [pick(suppliers, 2), tag('admin'), 25_000 + rand(`st${period}`) * 30_000, 'Stationery'],
      [pick(suppliers, 4), tag('admin'), 60_000, 'Cleaning services'],
    ];
    bills.forEach(([supplier, expense, raw, label], i) => {
      const amount = Math.round(raw / 100) * 100;
      const billDate = day(1 + i * 2);
      post('journal', billDate, `${label} ${period}`, [
        L(expense, amount, 0),
        L(supplier, 0, amount, label),
      ]);
      // Last month's bills: one unpaid supplier.
      if (!(k === 0 || (k === -1 && i === 1))) {
        post('payment', addDays(billDate, 12), `Paid: ${label}`, [
          L(supplier, amount, 0),
          L(meezan, 0, amount),
        ]);
      }
    });

    // Headsets every quarter.
    if (k % 3 === 0) {
      const amount = 380_000;
      post('journal', day(12), 'Headsets and equipment', [
        L(code('010202'), amount, 0),
        L(pick(suppliers, 3), 0, amount, 'Headsets'),
      ]);
      post('payment', day(26), 'Paid TeleSoft', [
        L(pick(suppliers, 3), amount, 0),
        L(mcb, 0, amount),
      ]);
    }

    // Salaries (paid on the last working day; the current month is paid by Payroll).
    if (k < 0) {
      const gross = Math.round(2_050_000 * growth);
      const tax = Math.round(gross * 0.04);
      post('payment', addDays(`${addMonths(period, 1)}-01`, -2), `Salaries ${period}`, [
        L(tag('salaries'), gross, 0),
        L(mcb, 0, gross - tax),
        L(tag('tax_payable'), 0, tax),
      ]);
    }

    // Small cash expenses, marketing and bank charges.
    post('payment', day(15), 'Petty cash: tea, snacks, courier', [
      L(tag('admin'), 18_500, 0),
      L(tag('cash'), 0, 18_500),
    ]);
    post('payment', day(20), 'Social media campaign', [
      L(tag('selling'), Math.round(70_000 + rand(`mk${period}`) * 60_000), 0),
      L(mcb, 0, Math.round(70_000 + rand(`mk${period}`) * 60_000)),
    ]);
    post('payment', day(28), 'Bank charges', [L(tag('bank_charges'), 2_350, 0), L(mcb, 0, 2_350)]);
    // Cash withdrawal for petty cash.
    post('journal', day(14), 'Cash withdrawn for petty cash', [
      L(tag('cash'), 25_000, 0),
      L(meezan, 0, 25_000),
    ]);
    // Fund the Meezan account that pays the suppliers.
    post('journal', day(2), 'Transfer MCB → Meezan', [L(meezan, 800_000, 0), L(mcb, 0, 800_000)]);
    // Move last month's collections from the merchant account to MCB.
    const available = balanceOf(db, ubl, totals(db, id, { to: day(27) }));
    const transfer = Math.min(1_300_000, Math.floor(available / 100_000) * 100_000);
    if (transfer > 0) {
      post('journal', day(27), 'Transfer UBL → MCB', [L(mcb, transfer, 0), L(ubl, 0, transfer)]);
    }
  }
}
