import { http, HttpResponse } from 'msw';

import { db, save, toAttendanceDto, type MockAttendance, type MockCompany } from '@/mocks/db';
import { leaveBalances } from '@/mocks/db/hr';
import { toPayslipDto } from '@/mocks/db/payroll';
import { isModuleActive, type ApiResponse, type EmployeeDashboardDto } from '@/types/contracts';
import { addDays, minutesBetween, monthOf, todayISO } from '@/utils/date';

import { lastWorkingDays } from './company';
import { apiUrl, errorResponse, guard, withMock } from './utils';

/** Minutes after midnight after which a check-in is late: office start + grace (settings). */
export function lateAfter(company: MockCompany): number {
  const [h = 9, m = 0] = company.settings.workStart.split(':').map(Number);
  return h * 60 + m + company.settings.graceMinutes;
}

function myWidgets(company: MockCompany, userId: string): Partial<EmployeeDashboardDto> {
  const state = db();
  const today = todayISO();
  const out: Partial<EmployeeDashboardDto> = {};
  if (isModuleActive('tasks', company.enabledModules)) {
    const mine = state.tasks.filter((t) => t.companyId === company.id && t.assigneeId === userId);
    const open = mine.filter((t) => t.status !== 'done');
    out.tasks = {
      open: open.length,
      dueThisWeek: open.filter((t) => t.dueDate && t.dueDate <= addDays(today, 7)).length,
      done: mine.length - open.length,
    };
  }
  if (isModuleActive('hr', company.enabledModules)) {
    const annual = leaveBalances(state, company, userId).find((b) => b.type === 'annual');
    out.leave = {
      remaining: annual?.remaining ?? 0,
      pending: state.leaves.filter((l) => l.userId === userId && l.status === 'pending').length,
    };
  }
  if (isModuleActive('payroll', company.enabledModules)) {
    const run = state.payrollRuns
      .filter((r) => r.companyId === company.id && r.status !== 'draft')
      .sort((a, b) => b.period.localeCompare(a.period))
      .find((r) => r.payslips.some((p) => p.userId === userId));
    const slip = run?.payslips.find((p) => p.userId === userId);
    out.latestPayslip =
      run && slip ? { id: toPayslipDto(run, slip).id, period: run.period, net: slip.net } : null;
  }
  return out;
}

function myRecords(userId: string): MockAttendance[] {
  return db()
    .attendance.filter((a) => a.userId === userId)
    .sort((a, b) => b.date.localeCompare(a.date));
}

export const employeeHandlers = [
  http.get(
    apiUrl('/dashboard/me'),
    withMock(({ request }) => {
      const { user, company, error } = guard(request, { company: true });
      if (error) return error;
      const tracking = isModuleActive('attendance', company.enabledModules);
      const records = tracking ? myRecords(user.id) : [];
      const today = records.find((r) => r.date === todayISO());
      const month = records.filter((r) => r.date.startsWith(monthOf()));
      const count = (s: string) => month.filter((r) => r.status === s).length;
      return HttpResponse.json({
        today: today ? toAttendanceDto(today) : null,
        month: {
          present: count('present'),
          late: count('late'),
          absent: count('absent'),
          leave: count('leave'),
          minutesWorked: month.reduce((s, r) => s + minutesBetween(r.checkIn, r.checkOut), 0),
        },
        last7Days: tracking
          ? lastWorkingDays(7).map((date) => {
              const r = records.find((x) => x.date === date);
              return {
                date,
                minutesWorked: r ? minutesBetween(r.checkIn, r.checkOut) : 0,
                status: r?.status ?? null,
              };
            })
          : [],
        ...myWidgets(company, user.id),
      } satisfies ApiResponse<'GET /dashboard/me'>);
    }),
  ),

  http.get(
    apiUrl('/attendance/me'),
    withMock(({ request }) => {
      const { user, error } = guard(request, {
        company: true,
        module: 'attendance',
        permission: 'attendance:self',
      });
      if (error) return error;
      const month = new URL(request.url).searchParams.get('month') ?? monthOf();
      const rows = myRecords(user.id)
        .filter((r) => r.date.startsWith(month))
        .map(toAttendanceDto);
      return HttpResponse.json(rows satisfies ApiResponse<'GET /attendance/me'>);
    }),
  ),

  http.post(
    apiUrl('/attendance/check-in'),
    withMock(({ request }) => {
      const { user, company, error } = guard(request, {
        company: true,
        module: 'attendance',
        permission: 'attendance:self',
      });
      if (error) return error;
      const date = todayISO();
      if (db().attendance.some((a) => a.userId === user.id && a.date === date)) {
        return errorResponse(409, 'ALREADY_CHECKED_IN', 'You have already checked in today.');
      }
      const now = new Date();
      const record: MockAttendance = {
        id: `att_${user.id}_${date}`,
        userId: user.id,
        companyId: company.id,
        date,
        checkIn: now.toISOString(),
        checkOut: null,
        status: now.getHours() * 60 + now.getMinutes() > lateAfter(company) ? 'late' : 'present',
      };
      db().attendance.push(record);
      save();
      return HttpResponse.json(
        toAttendanceDto(record) satisfies ApiResponse<'POST /attendance/check-in'>,
        { status: 201 },
      );
    }),
  ),

  http.post(
    apiUrl('/attendance/check-out'),
    withMock(({ request }) => {
      const { user, error } = guard(request, {
        company: true,
        module: 'attendance',
        permission: 'attendance:self',
      });
      if (error) return error;
      const record = db().attendance.find((a) => a.userId === user.id && a.date === todayISO());
      if (!record?.checkIn) {
        return errorResponse(409, 'NOT_CHECKED_IN', 'Check in before checking out.');
      }
      if (record.checkOut) {
        return errorResponse(409, 'ALREADY_CHECKED_OUT', 'You have already checked out today.');
      }
      record.checkOut = new Date().toISOString();
      save();
      return HttpResponse.json(
        toAttendanceDto(record) satisfies ApiResponse<'POST /attendance/check-out'>,
      );
    }),
  ),
];
