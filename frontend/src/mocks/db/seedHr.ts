import type { Department } from '@/types/contracts';
import { addDays, isWeekend } from '@/utils/date';

import { employeeRecord, workingDaysBetween } from './hr';

import type { MockDb, MockLeave } from './types';

/** Designation, department and basic salary (PKR) per seeded user. */
const PROFILES: Record<string, [string, Department, number]> = {
  usr_acme_admin: ['Chief Operating Officer', 'management', 350000],
  usr_acme_emp: ['Customer Support Associate', 'support', 65000],
  usr_acme_hr: ['HR Manager', 'hr', 180000],
  usr_acme_acc: ['Senior Accountant', 'finance', 160000],
  usr_acme_lead: ['Team Lead, Inbound', 'operations', 140000],
  usr_acme_e1: ['Sales Executive', 'sales', 70000],
  usr_acme_e2: ['Customer Support Associate', 'support', 60000],
  usr_acme_e3: ['Quality Analyst', 'operations', 75000],
  usr_acme_e4: ['Customer Support Associate', 'support', 58000],
  usr_acme_e5: ['IT Support Engineer', 'it', 90000],
  usr_acme_e6: ['Sales Executive', 'sales', 68000],
  usr_acme_e7: ['Customer Support Associate', 'support', 55000],
};

/** The first working day on or after `iso`. */
function nextWorkingDay(iso: string): string {
  let d = iso;
  while (isWeekend(d)) d = addDays(d, 1);
  return d;
}

export function seedHr(db: MockDb, today: string): void {
  const companyUsers = db.users.filter((u) => u.companyId);
  companyUsers.forEach((u, i) => {
    const rec = employeeRecord(db, u);
    const [designation, department, basic] = PROFILES[u.id] ?? [
      u.role === 'COMPANY_ADMIN' ? 'Managing Director' : 'Associate',
      u.role === 'COMPANY_ADMIN' ? 'management' : 'operations',
      u.role === 'COMPANY_ADMIN' ? 250000 : 55000 + (i % 5) * 4000,
    ];
    rec.designation = designation;
    rec.department = department;
    rec.basicSalary = basic;
    rec.allowances = {
      house: Math.round(basic * 0.3),
      transport: 5000,
      medical: Math.round(basic * 0.05),
    };
    rec.taxPercent = basic >= 150000 ? 10 : basic >= 100000 ? 5 : basic >= 60000 ? 1 : 0;
    rec.cnic = `42101-${String(1000000 + i * 7919).slice(0, 7)}-${i % 9}`;
    rec.address = 'Karachi, Pakistan';
    rec.emergencyContact = `+92 300 ${String(1000000 + i * 1237).slice(0, 7)}`;
    rec.bankAccount = `PK36MEZN00${String(1000000000000 + i * 104729).slice(0, 14)}`;
  });

  const leave = (
    id: string,
    userId: string,
    type: MockLeave['type'],
    fromOffset: number,
    length: number,
    status: MockLeave['status'],
    reason: string,
  ): MockLeave => {
    const from = nextWorkingDay(addDays(today, fromOffset));
    let to = from;
    for (let n = 1; n < length; n++) to = nextWorkingDay(addDays(to, 1));
    return {
      id,
      companyId: 'cmp_acme',
      userId,
      type,
      from,
      to,
      days: workingDaysBetween(from, to),
      reason,
      status,
      decidedBy: status === 'pending' ? null : 'usr_acme_hr',
      decisionNote: status === 'rejected' ? 'Peak week: please pick other dates.' : null,
      createdAt: `${addDays(from, -7)}T10:00:00.000Z`,
    };
  };

  db.leaves.push(
    leave('lv_1', 'usr_acme_emp', 'annual', -24, 2, 'approved', 'Family wedding in Lahore.'),
    leave('lv_2', 'usr_acme_emp', 'sick', -9, 1, 'approved', 'Fever.'),
    leave('lv_3', 'usr_acme_e1', 'annual', -16, 3, 'approved', 'Travelling home.'),
    leave('lv_4', 'usr_acme_e3', 'casual', -5, 1, 'approved', 'Personal errand.'),
    leave('lv_5', 'usr_acme_e2', 'annual', 6, 3, 'pending', 'Sister’s wedding.'),
    leave('lv_6', 'usr_acme_e4', 'sick', 1, 1, 'pending', 'Doctor’s appointment.'),
    leave('lv_7', 'usr_acme_e6', 'casual', 3, 1, 'rejected', 'Personal work.'),
  );
}
