import {
  LEAVE_TYPES,
  type EmployeeDto,
  type EmployeeReportDto,
  type LeaveBalanceDto,
  type LeaveRequestDto,
} from '@/types/contracts';
import { eachDay, isWeekend, minutesBetween, todayISO } from '@/utils/date';

import type { MockCompany, MockDb, MockEmployee, MockLeave, MockUser } from './types';

/** Mon–Fri days in an inclusive range. */
export function workingDaysBetween(from: string, to: string): number {
  if (to < from) return 0;
  return eachDay(from, to).filter((d) => !isWeekend(d)).length;
}

function codeFor(db: MockDb, company: MockCompany): string {
  const prefix = company.slug
    .replace(/[^a-z]/g, '')
    .slice(0, 3)
    .toUpperCase()
    .padEnd(3, 'X');
  const n = db.employees.filter((e) => e.companyId === company.id).length + 1;
  return `${prefix}-${String(n).padStart(4, '0')}`;
}

/** The HR record of a company user, created with defaults the first time it is needed. */
export function employeeRecord(db: MockDb, user: MockUser): MockEmployee {
  const existing = db.employees.find((e) => e.userId === user.id);
  if (existing) return existing;
  const company = db.companies.find((c) => c.id === user.companyId);
  if (!company) throw new Error(`employeeRecord: ${user.id} has no company`);
  const record: MockEmployee = {
    userId: user.id,
    companyId: company.id,
    employeeCode: codeFor(db, company),
    designation: user.role === 'EMPLOYEE' ? 'Associate' : 'Manager',
    department: 'operations',
    joiningDate: user.createdAt,
    cnic: '',
    address: '',
    emergencyContact: '',
    bankAccount: '',
    basicSalary: 0,
    allowances: { house: 0, transport: 0, medical: 0 },
    taxPercent: 0,
  };
  db.employees.push(record);
  return record;
}

export function toEmployeeDto(db: MockDb, user: MockUser): EmployeeDto {
  const { companyId: _companyId, ...record } = employeeRecord(db, user);
  return {
    ...record,
    name: user.name,
    email: user.email,
    ...(user.phone ? { phone: user.phone } : {}),
    role: user.role,
    status: user.status,
  };
}

export function toLeaveDto(db: MockDb, leave: MockLeave): LeaveRequestDto {
  const { companyId: _companyId, decidedBy, ...rest } = leave;
  return {
    ...rest,
    userName: db.users.find((u) => u.id === leave.userId)?.name ?? '—',
    decidedBy: decidedBy ? (db.users.find((u) => u.id === decidedBy)?.name ?? '—') : null,
  };
}

export function leaveBalances(
  db: MockDb,
  company: MockCompany,
  userId: string,
  year: string = todayISO().slice(0, 4),
): LeaveBalanceDto[] {
  const mine = db.leaves.filter((l) => l.userId === userId && l.from.startsWith(year));
  return LEAVE_TYPES.map((type) => {
    const allowance = type === 'unpaid' ? null : company.settings.leavePolicy[type];
    const sum = (status: MockLeave['status']) =>
      mine.filter((l) => l.type === type && l.status === status).reduce((s, l) => s + l.days, 0);
    const used = sum('approved');
    const pending = sum('pending');
    return {
      type,
      allowance,
      used,
      pending,
      remaining: allowance === null ? null : Math.max(0, allowance - used - pending),
    };
  });
}

const pct = (part: number, whole: number) => (whole === 0 ? 100 : Math.round((part / whole) * 100));

/** Attendance + task performance for one employee over a date range. */
export function employeeReport(
  db: MockDb,
  user: MockUser,
  from: string,
  to: string,
  today: string = todayISO(),
): EmployeeReportDto {
  const record = employeeRecord(db, user);
  const end = to < today ? to : today;
  const start = from > record.joiningDate ? from : record.joiningDate;
  const workingDays = workingDaysBetween(start, end);
  const rows = db.attendance.filter(
    (a) => a.userId === user.id && a.date >= start && a.date <= end,
  );
  const count = (s: string) => rows.filter((r) => r.status === s).length;
  const present = count('present');
  const late = count('late');
  const leave = count('leave');
  const absent = Math.max(0, workingDays - present - late - leave);
  const worked = rows.filter((r) => r.checkIn && r.checkOut);

  const tasks = db.tasks.filter(
    (t) =>
      t.assigneeId === user.id &&
      t.createdAt.slice(0, 10) <= to &&
      (!t.completedAt || t.completedAt.slice(0, 10) >= from),
  );
  const completed = tasks.filter(
    (t) => t.completedAt && t.completedAt.slice(0, 10) >= from && t.completedAt.slice(0, 10) <= to,
  );
  const withDue = completed.filter((t) => t.dueDate);
  const onTime = withDue.filter((t) => (t.completedAt ?? '').slice(0, 10) <= (t.dueDate ?? ''));
  const overdue = tasks.filter((t) => !t.completedAt && t.dueDate && t.dueDate < end).length;

  const attendanceRate = pct(present + late + leave, workingDays);
  const punctuality = pct(present, present + late);
  const completionRate = pct(completed.length, tasks.length);
  const onTimeRate = pct(onTime.length, withDue.length);
  const score = Math.round(
    attendanceRate * 0.4 + punctuality * 0.2 + completionRate * 0.25 + onTimeRate * 0.15,
  );

  return {
    employee: {
      userId: user.id,
      name: user.name,
      employeeCode: record.employeeCode,
      designation: record.designation,
      department: record.department,
      joiningDate: record.joiningDate,
    },
    from,
    to,
    attendance: {
      workingDays,
      present,
      late,
      absent,
      leave,
      attendanceRate,
      punctuality,
      averageMinutes: worked.length
        ? Math.round(
            worked.reduce((s, r) => s + minutesBetween(r.checkIn, r.checkOut), 0) / worked.length,
          )
        : 0,
    },
    tasks: {
      assigned: tasks.length,
      completed: completed.length,
      overdue,
      onTimeRate,
      points: completed.reduce((s, t) => s + (t.points ?? 0), 0),
    },
    score,
    rating:
      score >= 85
        ? 'outstanding'
        : score >= 70
          ? 'good'
          : score >= 50
            ? 'average'
            : 'needs_improvement',
  };
}
