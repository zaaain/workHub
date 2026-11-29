import { accountingDashboard, accountByTag, balanceOf, totals, trialBalance } from './ledger';
import { createSeed } from './seed';

/** Invariants of the seeded data, so dashboards and reports always show sensible numbers. */
describe.each(['2026-11-18', '2026-03-02', '2027-01-31', '2026-06-15'])('seed on %s', (today) => {
  const db = createSeed(today);
  const acme = db.companies.find((c) => c.id === 'cmp_acme');
  if (!acme) throw new Error('no acme');

  it('every voucher balances and the trial balance agrees', () => {
    for (const v of db.vouchers) {
      const dr = v.lines.reduce((s, l) => s + l.debit, 0);
      const cr = v.lines.reduce((s, l) => s + l.credit, 0);
      expect(Math.round(dr * 100)).toBe(Math.round(cr * 100));
    }
    const tb = trialBalance(db, acme.id, today);
    expect(tb.totalDebit).toBeCloseTo(tb.totalCredit, 2);
    expect(tb.rows.length).toBeGreaterThan(10);
  });

  it('cash and bank never go negative', () => {
    for (const v of db.vouchers.filter((x) => x.companyId === acme.id)) {
      const sums = totals(db, acme.id, { to: v.date });
      for (const b of db.banks.filter((x) => x.companyId === acme.id)) {
        const account = db.accounts.find((a) => a.id === b.accountId);
        if (account) expect(balanceOf(db, account, sums)).toBeGreaterThanOrEqual(0);
      }
      expect(balanceOf(db, accountByTag(db, acme.id, 'cash'), sums)).toBeGreaterThanOrEqual(0);
    }
  });

  it('the accounting dashboard has a full year and makes a profit overall', () => {
    const d = accountingDashboard(db, acme, today);
    expect(d.incomeExpense).toHaveLength(12);
    expect(d.cashFlow).toHaveLength(8);
    const income = d.incomeExpense.reduce((s, m) => s + m.income, 0);
    const expense = d.incomeExpense.reduce((s, m) => s + m.expense, 0);
    expect(income).toBeGreaterThan(expense);
    expect(d.debtors).toBeGreaterThan(0);
    expect(d.expenseBreakdown[0]?.amount).toBeGreaterThan(0);
  });

  it("last month's payroll is paid, with a payslip for the demo employee", () => {
    const run = db.payrollRuns.find((r) => r.companyId === acme.id);
    expect(run?.status).toBe('paid');
    const slip = run?.payslips.find((p) => p.userId === 'usr_acme_emp');
    expect(slip?.net).toBeGreaterThan(0);
    expect(slip?.gross).toBe(65000 + 19500 + 5000 + 3250);
    expect((slip?.presentDays ?? 0) + (slip?.leaveDays ?? 0) + (slip?.unpaidDays ?? 0)).toBe(
      slip?.workingDays,
    );
  });

  it('approved leave shows as leave in attendance', () => {
    const leave = db.leaves.find((l) => l.id === 'lv_1');
    const record = db.attendance.find((a) => a.userId === leave?.userId && a.date === leave.from);
    expect(record?.status).toBe('leave');
  });

  it('seeds a board with tasks in every column', () => {
    const statuses = new Set(
      db.tasks.filter((t) => t.projectId === 'prj_ops').map((t) => t.status),
    );
    expect(statuses.size).toBe(5);
  });
});
