import type { PayrollRunDetailDto, PayrollRunDto, PayslipDto } from '@/types/contracts';
import { addDays, addMonths, eachDay, isWeekend, todayISO } from '@/utils/date';

import { employeeRecord } from './hr';

import type { MockCompany, MockDb, MockPayrollRun, MockUser } from './types';

/** First and last ISO date of a `YYYY-MM` period. */
export function periodRange(period: string): { from: string; to: string } {
  return { from: `${period}-01`, to: addDays(`${addMonths(period, 1)}-01`, -1) };
}

/** Users paid by payroll: active company users who joined before the period ended. */
export function payrollUsers(db: MockDb, company: MockCompany, period: string): MockUser[] {
  const { to } = periodRange(period);
  return db.users
    .filter(
      (u) =>
        u.companyId === company.id && u.status === 'active' && !u.deletedAt && u.createdAt <= to,
    )
    .sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * One employee's payslip for a month, from their salary, attendance and approved leave.
 *
 * - Working days: Mon–Fri of the month. Days after today (current month) count as worked.
 * - Paid leave (annual / sick / casual) is paid; unpaid leave and absences deduct a day's basic.
 * - Every `latesPerDeduction` late arrivals deduct one day's basic.
 * - Tax: `taxPercent` of (gross − attendance deductions).
 */
export function computePayslip(
  db: MockDb,
  company: MockCompany,
  user: MockUser,
  period: string,
  today: string = todayISO(),
): MockPayrollRun['payslips'][number] {
  const rec = employeeRecord(db, user);
  const { from, to } = periodRange(period);
  const days = eachDay(from, to).filter((d) => !isWeekend(d));
  const workingDays = days.length;
  const counted = days.filter((d) => d <= today && d >= rec.joiningDate);
  const notEmployed = days.filter((d) => d < rec.joiningDate).length;

  let presentDays = days.length - counted.length - notEmployed; // future days count as worked
  let leaveDays = 0;
  let unpaidDays = notEmployed;
  let lateCount = 0;
  for (const date of counted) {
    const att = db.attendance.find((a) => a.userId === user.id && a.date === date);
    const unpaid = db.leaves.some(
      (l) =>
        l.userId === user.id &&
        l.status === 'approved' &&
        l.type === 'unpaid' &&
        l.from <= date &&
        date <= l.to,
    );
    if (att?.status === 'present' || att?.status === 'late') {
      presentDays += 1;
      if (att.status === 'late') lateCount += 1;
    } else if (att?.status === 'leave' && !unpaid) leaveDays += 1;
    else unpaidDays += 1;
  }

  const daily = workingDays ? rec.basicSalary / workingDays : 0;
  const earnings = [
    { code: 'basic', amount: rec.basicSalary },
    { code: 'house', amount: rec.allowances.house },
    { code: 'transport', amount: rec.allowances.transport },
    { code: 'medical', amount: rec.allowances.medical },
  ].filter((l) => l.amount > 0);
  const gross = earnings.reduce((s, l) => s + l.amount, 0);
  const absent = Math.round(daily * unpaidDays);
  const latePenaltyDays =
    company.settings.latesPerDeduction > 0
      ? Math.floor(lateCount / company.settings.latesPerDeduction)
      : 0;
  const late = Math.round(daily * latePenaltyDays);
  const tax = Math.round(((gross - absent - late) * rec.taxPercent) / 100);
  const deductions = [
    { code: 'absent', amount: absent },
    { code: 'late', amount: late },
    { code: 'tax', amount: Math.max(0, tax) },
  ].filter((l) => l.amount > 0);
  const totalDeductions = deductions.reduce((s, l) => s + l.amount, 0);

  return {
    id: `ps_${period}_${user.id}`,
    userId: user.id,
    employeeName: user.name,
    employeeCode: rec.employeeCode,
    designation: rec.designation,
    department: rec.department,
    bankAccount: rec.bankAccount,
    workingDays,
    presentDays,
    leaveDays,
    unpaidDays,
    lateCount,
    earnings,
    deductions,
    gross,
    totalDeductions,
    net: Math.max(0, gross - totalDeductions),
  };
}

export function computeRunPayslips(
  db: MockDb,
  company: MockCompany,
  period: string,
  today: string = todayISO(),
): MockPayrollRun['payslips'] {
  return payrollUsers(db, company, period).map((u) =>
    computePayslip(db, company, u, period, today),
  );
}

export function toPayslipDto(
  run: MockPayrollRun,
  slip: MockPayrollRun['payslips'][number],
): PayslipDto {
  return {
    ...slip,
    id: `${run.id}--${slip.userId}`,
    runId: run.id,
    period: run.period,
    status: run.status,
  };
}

export function toRunDto(run: MockPayrollRun): PayrollRunDto {
  const sum = (k: 'gross' | 'totalDeductions' | 'net') =>
    run.payslips.reduce((s, p) => s + p[k], 0);
  return {
    id: run.id,
    period: run.period,
    status: run.status,
    employees: run.payslips.length,
    gross: sum('gross'),
    deductions: sum('totalDeductions'),
    net: sum('net'),
    createdAt: run.createdAt,
    finalizedAt: run.finalizedAt,
    paidAt: run.paidAt,
  };
}

export function toRunDetailDto(run: MockPayrollRun): PayrollRunDetailDto {
  return { ...toRunDto(run), payslips: run.payslips.map((p) => toPayslipDto(run, p)) };
}
