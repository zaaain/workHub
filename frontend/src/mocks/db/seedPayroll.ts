import { isModuleActive } from '@/types/contracts';
import { addMonths, monthOf } from '@/utils/date';

import { computeRunPayslips, periodRange } from './payroll';

import type { MockDb } from './types';

/** Last month's payroll is paid for every company running Payroll. */
export function seedPayroll(db: MockDb, today: string): void {
  const period = addMonths(monthOf(today), -1);
  for (const company of db.companies) {
    if (company.status === 'suspended' || !isModuleActive('payroll', company.enabledModules)) {
      continue;
    }
    const { to } = periodRange(period);
    db.payrollRuns.push({
      id: `run_${company.id}_${period}`,
      companyId: company.id,
      period,
      status: 'paid',
      createdAt: `${to}T09:00:00.000Z`,
      finalizedAt: `${to}T12:00:00.000Z`,
      paidAt: `${to}T15:00:00.000Z`,
      payslips: computeRunPayslips(db, company, period, today),
    });
  }
}
