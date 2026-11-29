import { http, HttpResponse } from 'msw';
import { z } from 'zod';

import {
  companyUsers as activeCompanyUsers,
  db,
  expireAccessTokens,
  findUserByEmail,
  newId,
  save,
  toAttendanceDto,
  toCompanyUserDto,
  type MockAttendance,
  type MockCompany,
  type MockUser,
} from '@/mocks/db';
import { companyFee, suiteDto, toCatalogDto } from '@/mocks/db/catalog';
import { sniffMime } from '@/mocks/db/files';
import { accountByTag, balanceOf, ensureChart, totals } from '@/mocks/db/ledger';
import { toRunDto } from '@/mocks/db/payroll';
import { tracksAttendance } from '@/mocks/db/seed';
import {
  BILLING_PLANS,
  COMPANY_ROLES,
  isModuleActive,
  isModuleKey,
  LOGO_MAX_BYTES,
  LOGO_MIME_TYPES,
  missingModuleDependencies,
  USER_STATUSES,
  type ApiResponse,
  type AttendanceRecordDto,
  type CompanyDashboardDto,
  type CompanySettingsDto,
  type DailyAttendanceDto,
  type ModuleKey,
  type Role,
} from '@/types/contracts';
import { addDays, isWeekend, todayISO } from '@/utils/date';

import { modulesForPlan, toModuleRequestDto } from './admin';
import { apiUrl, errorResponse, guard, readBody, readUpload, withMock } from './utils';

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
  return activeCompanyUsers(company.id);
}

const hhmm = /^([01]\d|2[0-3]):[0-5]\d$/;

const settingsSchema = z
  .object({
    name: z.string().trim().min(2, 'Name is too short').max(80),
    slogan: z.string().trim().max(120),
    ntn: z.string().trim().max(30),
    taxNumber: z.string().trim().max(40),
    address: z.string().trim().max(200),
    phone: z.string().trim().max(30),
    email: z.union([z.literal(''), z.email('Enter a valid email address')]),
    website: z.union([z.literal(''), z.url({ protocol: /^https?$/, error: 'Enter a valid URL' })]),
    primaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Use a hex colour like #0284c7'),
    workStart: z.string().regex(hhmm, 'Use HH:mm'),
    graceMinutes: z.number().int().min(0).max(120),
    leavePolicy: z.object({
      annual: z.number().int().min(0).max(60),
      sick: z.number().int().min(0).max(60),
      casual: z.number().int().min(0).max(60),
    }),
    latesPerDeduction: z.number().int().min(0).max(31),
  })
  .partial();

const moduleRequestSchema = z.object({
  plan: z.enum(BILLING_PLANS),
  modules: z.array(z.string()).max(20),
  note: z.string().trim().max(500).optional(),
});

function toSettingsDto(company: MockCompany): CompanySettingsDto {
  return {
    name: company.name,
    logoUrl: company.branding.logoUrl,
    primaryColor: company.branding.primaryColor,
    ...company.settings,
  };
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

/** Dashboard tiles for the company's other active modules. */
function moduleWidgets(company: MockCompany): Partial<CompanyDashboardDto> {
  const state = db();
  const today = todayISO();
  const on = (m: ModuleKey) => isModuleActive(m, company.enabledModules);
  const out: Partial<CompanyDashboardDto> = {};
  if (on('tasks')) {
    const tasks = state.tasks.filter((t) => t.companyId === company.id);
    const open = tasks.filter((t) => t.status !== 'done');
    out.tasks = {
      open: open.length,
      overdue: open.filter((t) => t.dueDate && t.dueDate < today).length,
      doneThisWeek: tasks.filter(
        (t) => t.completedAt && t.completedAt.slice(0, 10) >= addDays(today, -6),
      ).length,
    };
  }
  if (on('hr')) {
    const leaves = state.leaves.filter((l) => l.companyId === company.id);
    out.leave = {
      pending: leaves.filter((l) => l.status === 'pending').length,
      onLeaveToday: leaves.filter(
        (l) => l.status === 'approved' && l.from <= today && today <= l.to,
      ).length,
    };
  }
  if (on('payroll')) {
    const last = state.payrollRuns
      .filter((r) => r.companyId === company.id)
      .sort((a, b) => b.period.localeCompare(a.period))[0];
    out.payroll = last
      ? { lastPeriod: last.period, net: toRunDto(last).net, status: last.status }
      : null;
  }
  if (on('accounting')) {
    ensureChart(state, company);
    const sums = totals(state, company.id, { to: today });
    const bal = (tag: string) => balanceOf(state, accountByTag(state, company.id, tag), sums);
    out.accounting = {
      cash: bal('cash') + bal('banks'),
      debtors: bal('debtors'),
      creditors: bal('creditors'),
    };
  }
  return out;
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
        ...moduleWidgets(company),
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

  http.get(
    apiUrl('/directory'),
    withMock(({ request }) => {
      const { company, error } = guard(request, { company: true });
      if (error) return error;
      const rows = companyUsers(company)
        .filter((u) => u.status === 'active')
        .sort((a, b) => a.name.localeCompare(b.name))
        .map((u) => ({
          id: u.id,
          name: u.name,
          role: u.role,
          ...(u.avatarUrl ? { avatarUrl: u.avatarUrl } : {}),
        }));
      return HttpResponse.json(rows satisfies ApiResponse<'GET /directory'>);
    }),
  ),

  http.delete(
    apiUrl('/users/:id'),
    withMock(({ request, params }) => {
      const {
        user: me,
        company,
        error,
      } = guard(request, { company: true, module: 'team', permission: 'users:write' });
      if (error) return error;
      const user = companyUsers(company).find((u) => u.id === String(params.id));
      if (!user) return errorResponse(404, 'NOT_FOUND', 'User not found.');
      if (user.id === me.id) {
        return errorResponse(422, 'VALIDATION_ERROR', 'You cannot delete your own account.');
      }
      // Soft delete: keeps attendance, payslips and history; the account can no longer sign in.
      user.deletedAt = new Date().toISOString();
      user.status = 'inactive';
      expireAccessTokens(user.id);
      for (const t of db().tasks)
        if (t.assigneeId === user.id && t.status !== 'done') t.assigneeId = null;
      save();
      return new HttpResponse(null, { status: 204 });
    }),
  ),

  /* ------------------------------------------------------------------ settings */

  http.get(
    apiUrl('/company/settings'),
    withMock(({ request }) => {
      // Any company user may read it (documents need the letterhead); only admins change it.
      const { company, error } = guard(request, { company: true });
      if (error) return error;
      return HttpResponse.json(
        toSettingsDto(company) satisfies ApiResponse<'GET /company/settings'>,
      );
    }),
  ),

  http.patch(
    apiUrl('/company/settings'),
    withMock(async ({ request }) => {
      const { company, error } = guard(request, { company: true, permission: 'company:settings' });
      if (error) return error;
      const body = await readBody(request, settingsSchema);
      if (body.error) return body.error;
      const { name, primaryColor, leavePolicy, ...rest } = body.data;
      if (name) company.name = name;
      if (primaryColor) company.branding.primaryColor = primaryColor.toLowerCase();
      if (leavePolicy) company.settings.leavePolicy = leavePolicy;
      Object.assign(company.settings, rest);
      save();
      return HttpResponse.json(
        toSettingsDto(company) satisfies ApiResponse<'PATCH /company/settings'>,
      );
    }),
  ),

  http.post(
    apiUrl('/company/logo'),
    withMock(async ({ request }) => {
      const { company, error } = guard(request, { company: true, permission: 'company:settings' });
      if (error) return error;
      const upload = await readUpload(
        request,
        { maxBytes: LOGO_MAX_BYTES, types: LOGO_MIME_TYPES },
        sniffMime,
      );
      if (upload.error) return upload.error;
      const bytes = new Uint8Array(await upload.file.arrayBuffer());
      let binary = '';
      for (const b of bytes) binary += String.fromCharCode(b);
      company.branding.logoUrl = `data:${upload.file.type};base64,${btoa(binary)}`;
      save();
      return HttpResponse.json(toSettingsDto(company) satisfies ApiResponse<'POST /company/logo'>);
    }),
  ),

  /* ------------------------------------------------------------------ modules marketplace */

  http.get(
    apiUrl('/company/modules'),
    withMock(({ request }) => {
      const { company, error } = guard(request, { company: true, roles: ['COMPANY_ADMIN'] });
      if (error) return error;
      const state = db();
      return HttpResponse.json({
        plan: company.plan,
        enabledModules: company.enabledModules,
        monthlyFee: companyFee(state, company),
        catalog: state.catalog
          .filter((m) => m.status === 'published')
          .map((m) => toCatalogDto(state, m)),
        suite: suiteDto(state),
        requests: state.moduleRequests
          .filter((r) => r.companyId === company.id)
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
          .map(toModuleRequestDto),
      } satisfies ApiResponse<'GET /company/modules'>);
    }),
  ),

  http.post(
    apiUrl('/company/module-requests'),
    withMock(async ({ request }) => {
      const { user, company, error } = guard(request, { company: true, roles: ['COMPANY_ADMIN'] });
      if (error) return error;
      const body = await readBody(request, moduleRequestSchema);
      if (body.error) return body.error;
      const state = db();
      if (state.moduleRequests.some((r) => r.companyId === company.id && r.status === 'pending')) {
        return errorResponse(
          409,
          'REQUEST_PENDING',
          'You already have a request waiting for approval.',
        );
      }
      const onSale = new Set(
        state.catalog
          .filter((m) => m.status === 'published' && isModuleKey(m.key))
          .map((m) => m.key),
      );
      // Modules already on stay allowed even if they are no longer sold to new companies.
      const unavailable = body.data.modules.filter(
        (m) => !onSale.has(m) && !(company.enabledModules as string[]).includes(m),
      );
      if (unavailable.length > 0) {
        return errorResponse(
          422,
          'MODULE_UNAVAILABLE',
          `Not available: ${unavailable.join(', ')}.`,
          {
            modules: `Not available: ${unavailable.join(', ')}.`,
          },
        );
      }
      const modules = modulesForPlan(body.data.plan, body.data.modules);
      const missing = modules.flatMap((m) => missingModuleDependencies(m, modules));
      if (missing.length > 0) {
        return errorResponse(422, 'MODULE_DEPENDENCY', 'Some modules need other modules.', {
          modules: `Also add: ${[...new Set(missing)].join(', ')}.`,
        });
      }
      const same =
        body.data.plan === company.plan &&
        modules.length === company.enabledModules.length &&
        modules.every((m) => company.enabledModules.includes(m));
      if (same) {
        return errorResponse(422, 'VALIDATION_ERROR', 'This is already your current plan.', {
          modules: 'This is already your current plan.',
        });
      }
      const req = {
        id: newId('mreq'),
        companyId: company.id,
        requestedBy: user.id,
        plan: body.data.plan,
        modules,
        note: body.data.note ?? null,
        status: 'pending' as const,
        decisionNote: null,
        createdAt: new Date().toISOString(),
        decidedAt: null,
      };
      state.moduleRequests.push(req);
      save();
      return HttpResponse.json(
        toModuleRequestDto(req) satisfies ApiResponse<'POST /company/module-requests'>,
        { status: 201 },
      );
    }),
  ),

  http.post(
    apiUrl('/company/module-requests/:id/cancel'),
    withMock(({ request, params }) => {
      const { company, error } = guard(request, { company: true, roles: ['COMPANY_ADMIN'] });
      if (error) return error;
      const req = db().moduleRequests.find(
        (r) => r.id === String(params.id) && r.companyId === company.id,
      );
      if (!req) return errorResponse(404, 'NOT_FOUND', 'Request not found.');
      if (req.status !== 'pending') {
        return errorResponse(409, 'NOT_PENDING', 'This request has already been decided.');
      }
      req.status = 'cancelled';
      req.decidedAt = new Date().toISOString();
      save();
      return HttpResponse.json(
        toModuleRequestDto(req) satisfies ApiResponse<'POST /company/module-requests/:id/cancel'>,
      );
    }),
  ),
];
