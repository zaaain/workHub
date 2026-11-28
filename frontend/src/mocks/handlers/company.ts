import { http, HttpResponse } from 'msw';
import { z } from 'zod';

import {
  db,
  findUserByEmail,
  newId,
  save,
  toAttendanceDto,
  toCompanyUserDto,
  type MockAttendance,
  type MockCompany,
  type MockUser,
} from '@/mocks/db';
import { tracksAttendance } from '@/mocks/db/seed';
import {
  COMPANY_ROLES,
  isModuleActive,
  USER_STATUSES,
  type ApiResponse,
  type AttendanceRecordDto,
  type DailyAttendanceDto,
  type Role,
} from '@/types/contracts';
import { addDays, isWeekend, todayISO } from '@/utils/date';

import { apiUrl, errorResponse, guard, readBody, withMock } from './utils';

/** Roles a company admin may give: the company roles plus EMPLOYEE (never platform roles). */
const ASSIGNABLE_ROLES = [...COMPANY_ROLES, 'EMPLOYEE'] as const satisfies readonly Role[];

const createSchema = z.object({
  name: z.string().trim().min(2, 'Name is too short').max(80),
  email: z.email('Enter a valid email address'),
  phone: z.string().trim().max(30).optional(),
  role: z.enum(ASSIGNABLE_ROLES, 'Choose a role'),
  password: z.string().min(8, 'Must be at least 8 characters'),
});

const updateSchema = z.object({
  name: z.string().trim().min(2, 'Name is too short').max(80).optional(),
  phone: z.string().trim().max(30).optional(),
  role: z.enum(ASSIGNABLE_ROLES).optional(),
  status: z.enum(USER_STATUSES).optional(),
});

function companyUsers(company: MockCompany): MockUser[] {
  return db().users.filter((u) => u.companyId === company.id);
}

/** The last `n` working days (Mon–Fri), oldest first, ending today. */
export function lastWorkingDays(n: number, today: string = todayISO()): string[] {
  const days: string[] = [];
  for (let d = today; days.length < n; d = addDays(d, -1)) if (!isWeekend(d)) days.unshift(d);
  return days;
}

/**
 * Every tracked user of the company for one day. Users without a record are "absent"
 * (for today: not checked in yet).
 */
export function attendanceForDay(company: MockCompany, date: string): AttendanceRecordDto[] {
  const { attendance, companies } = db();
  return companyUsers(company)
    .filter((u) => tracksAttendance(u, companies) && u.createdAt <= date)
    .map((u) => {
      const record = attendance.find((a) => a.userId === u.id && a.date === date);
      const fallback: MockAttendance = {
        id: `att_${u.id}_${date}`,
        userId: u.id,
        companyId: company.id,
        date,
        checkIn: null,
        checkOut: null,
        status: 'absent',
      };
      return toAttendanceDto(record ?? fallback);
    })
    .sort((a, b) => a.userName.localeCompare(b.userName));
}

function dailyCounts(company: MockCompany, date: string): DailyAttendanceDto {
  const rows = isWeekend(date) ? [] : attendanceForDay(company, date);
  return {
    date,
    present: rows.filter((r) => r.status === 'present').length,
    late: rows.filter((r) => r.status === 'late').length,
    absent: rows.filter((r) => r.status === 'absent').length,
  };
}

export const companyHandlers = [
  http.get(
    apiUrl('/dashboard/company'),
    withMock(({ request }) => {
      const { company, error } = guard(request, { company: true });
      if (error) return error;
      const users = companyUsers(company);
      const active = users.filter((u) => u.status === 'active');
      const tracking = isModuleActive('attendance', company.enabledModules);
      const today = dailyCounts(company, todayISO());
      const roles = [...new Set(active.map((u) => u.role))];
      return HttpResponse.json({
        totalUsers: users.length,
        activeUsers: active.length,
        presentToday: tracking ? today.present : 0,
        lateToday: tracking ? today.late : 0,
        absentToday: tracking ? today.absent : 0,
        last7Days: tracking ? lastWorkingDays(7).map((d) => dailyCounts(company, d)) : [],
        usersByRole: roles
          .map((role) => ({ role, count: active.filter((u) => u.role === role).length }))
          .sort((a, b) => b.count - a.count),
      } satisfies ApiResponse<'GET /dashboard/company'>);
    }),
  ),

  http.get(
    apiUrl('/users'),
    withMock(({ request }) => {
      const { company, error } = guard(request, {
        company: true,
        module: 'team',
        permission: 'users:read',
      });
      if (error) return error;
      const rows = companyUsers(company)
        .sort((a, b) => a.name.localeCompare(b.name))
        .map(toCompanyUserDto);
      return HttpResponse.json(rows satisfies ApiResponse<'GET /users'>);
    }),
  ),

  http.post(
    apiUrl('/users'),
    withMock(async ({ request }) => {
      const { company, error } = guard(request, {
        company: true,
        module: 'team',
        permission: 'users:write',
      });
      if (error) return error;
      const body = await readBody(request, createSchema);
      if (body.error) return body.error;
      if (findUserByEmail(body.data.email)) {
        return errorResponse(409, 'EMAIL_TAKEN', 'This email is already registered.', {
          email: 'This email is already registered.',
        });
      }
      const user: MockUser = {
        id: newId('usr'),
        name: body.data.name,
        email: body.data.email.toLowerCase(),
        ...(body.data.phone ? { phone: body.data.phone } : {}),
        role: body.data.role,
        companyId: company.id,
        password: body.data.password,
        status: 'active',
        createdAt: todayISO(),
      };
      db().users.push(user);
      save();
      return HttpResponse.json(toCompanyUserDto(user) satisfies ApiResponse<'POST /users'>, {
        status: 201,
      });
    }),
  ),

  http.patch(
    apiUrl('/users/:id'),
    withMock(async ({ request, params }) => {
      const {
        user: me,
        company,
        error,
      } = guard(request, {
        company: true,
        module: 'team',
        permission: 'users:write',
      });
      if (error) return error;
      const body = await readBody(request, updateSchema);
      if (body.error) return body.error;
      // Tenant isolation: another company's user is simply "not found".
      const user = companyUsers(company).find((u) => u.id === String(params.id));
      if (!user) return errorResponse(404, 'NOT_FOUND', 'User not found.');
      if (user.id === me.id && body.data.status === 'inactive') {
        return errorResponse(422, 'VALIDATION_ERROR', 'You cannot deactivate your own account.', {
          status: 'You cannot deactivate your own account.',
        });
      }
      if (user.id === me.id && body.data.role && body.data.role !== me.role) {
        return errorResponse(422, 'VALIDATION_ERROR', 'You cannot change your own role.', {
          role: 'You cannot change your own role.',
        });
      }
      const { name, phone, role, status } = body.data;
      if (name) user.name = name;
      if (phone !== undefined) {
        if (phone) user.phone = phone;
        else delete user.phone;
      }
      if (role) user.role = role;
      if (status) user.status = status;
      save();
      return HttpResponse.json(toCompanyUserDto(user) satisfies ApiResponse<'PATCH /users/:id'>);
    }),
  ),

  http.get(
    apiUrl('/attendance'),
    withMock(({ request }) => {
      const { company, error } = guard(request, {
        company: true,
        module: 'attendance',
        permission: 'attendance:read',
      });
      if (error) return error;
      const date = new URL(request.url).searchParams.get('date') ?? todayISO();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        return errorResponse(422, 'VALIDATION_ERROR', 'Invalid date.', { date: 'Use YYYY-MM-DD' });
      }
      const rows = date > todayISO() || isWeekend(date) ? [] : attendanceForDay(company, date);
      return HttpResponse.json(rows satisfies ApiResponse<'GET /attendance'>);
    }),
  ),
];
