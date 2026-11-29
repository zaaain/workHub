import { http, HttpResponse } from 'msw';
import { z } from 'zod';

import {
  companyUser,
  companyUsers,
  db,
  newId,
  save,
  type MockDocument,
  type MockUser,
} from '@/mocks/db';
import { deleteFile, getFile, putFile, sniffMime } from '@/mocks/db/files';
import {
  employeeReport,
  leaveBalances,
  toEmployeeDto,
  toLeaveDto,
  employeeRecord,
  workingDaysBetween,
} from '@/mocks/db/hr';
import { ROLE_PERMISSIONS } from '@/mocks/db/permissions';
import {
  DEPARTMENTS,
  DOCUMENT_CATEGORIES,
  DOCUMENT_MAX_BYTES,
  DOCUMENT_MIME_TYPES,
  LEAVE_STATUSES,
  LEAVE_TYPES,
  type ApiResponse,
  type DocumentDto,
} from '@/types/contracts';
import { addDays, eachDay, isWeekend, monthOf, todayISO } from '@/utils/date';

import { apiUrl, dateParam, errorResponse, guard, readBody, readUpload, withMock } from './utils';

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD');
const money = z.number().min(0).max(100_000_000);

const employeeSchema = z
  .object({
    designation: z.string().trim().min(2).max(80),
    department: z.enum(DEPARTMENTS),
    joiningDate: isoDate,
    cnic: z.union([z.literal(''), z.string().regex(/^\d{5}-\d{7}-\d$/, 'Use 12345-1234567-1')]),
    address: z.string().trim().max(200),
    emergencyContact: z.string().trim().max(60),
    bankAccount: z.string().trim().max(34),
    basicSalary: money,
    allowances: z.object({ house: money, transport: money, medical: money }),
    taxPercent: z.number().min(0).max(50),
  })
  .partial();

const leaveSchema = z
  .object({
    type: z.enum(LEAVE_TYPES),
    from: isoDate,
    to: isoDate,
    reason: z.string().trim().min(3, 'Give a short reason').max(500),
  })
  .refine((v) => v.from <= v.to, { path: ['to'], error: 'End date is before the start date' });

const decideSchema = z.object({
  decision: z.enum(['approve', 'reject']),
  note: z.string().trim().max(500).optional(),
});

function toDocumentDto(doc: MockDocument): DocumentDto {
  const name = (id: string) => db().users.find((u) => u.id === id)?.name ?? '—';
  const { companyId: _c, ...rest } = doc;
  return { ...rest, ownerName: name(doc.ownerId), uploadedBy: name(doc.uploadedBy) };
}

function documentsOf(ownerId: string): DocumentDto[] {
  return db()
    .documents.filter((d) => d.ownerId === ownerId)
    .sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt))
    .map(toDocumentDto);
}

async function storeUpload(request: Request, companyId: string, owner: MockUser, by: MockUser) {
  const upload = await readUpload(
    request,
    { maxBytes: DOCUMENT_MAX_BYTES, types: DOCUMENT_MIME_TYPES },
    sniffMime,
  );
  if (upload.error) return { error: upload.error };
  const category = z.enum(DOCUMENT_CATEGORIES).safeParse(upload.fields.get('category'));
  if (!category.success) {
    return {
      error: errorResponse(422, 'VALIDATION_ERROR', 'Choose a category.', {
        category: 'Choose a category.',
      }),
    };
  }
  const doc: MockDocument = {
    id: newId('doc'),
    companyId,
    ownerId: owner.id,
    name: upload.name,
    category: category.data,
    mimeType: upload.file.type,
    size: upload.file.size,
    uploadedBy: by.id,
    uploadedAt: new Date().toISOString(),
  };
  await putFile(doc.id, upload.file);
  db().documents.push(doc);
  save();
  return { doc };
}

/** Report range from `?from&to` (default: this month so far). */
function reportRange(request: Request) {
  const from = dateParam(request, 'from', `${monthOf()}-01`);
  const to = dateParam(request, 'to', todayISO());
  if (!from || !to || from > to) return null;
  return { from, to };
}

/** Mark approved leave in attendance for days that have already started. */
function applyLeaveToAttendance(leave: {
  userId: string;
  companyId: string;
  from: string;
  to: string;
}) {
  const today = todayISO();
  for (const date of eachDay(leave.from, leave.to)) {
    if (isWeekend(date) || date > today) continue;
    const existing = db().attendance.find((a) => a.userId === leave.userId && a.date === date);
    if (existing) {
      if (!existing.checkIn) existing.status = 'leave';
    } else {
      db().attendance.push({
        id: `att_${leave.userId}_${date}`,
        userId: leave.userId,
        companyId: leave.companyId,
        date,
        checkIn: null,
        checkOut: null,
        status: 'leave',
      });
    }
  }
}

export const hrHandlers = [
  /* ------------------------------------------------------------------ employee records */

  http.get(
    apiUrl('/hr/employees'),
    withMock(({ request }) => {
      const { company, error } = guard(request, {
        company: true,
        module: 'hr',
        permission: 'hr:read',
      });
      if (error) return error;
      const rows = companyUsers(company.id)
        .sort((a, b) => a.name.localeCompare(b.name))
        .map((u) => toEmployeeDto(db(), u));
      save();
      return HttpResponse.json(rows satisfies ApiResponse<'GET /hr/employees'>);
    }),
  ),

  http.get(
    apiUrl('/hr/employees/:id'),
    withMock(({ request, params }) => {
      const { company, error } = guard(request, {
        company: true,
        module: 'hr',
        permission: 'hr:read',
      });
      if (error) return error;
      const user = companyUser(company.id, String(params.id));
      if (!user) return errorResponse(404, 'NOT_FOUND', 'Employee not found.');
      return HttpResponse.json(
        toEmployeeDto(db(), user) satisfies ApiResponse<'GET /hr/employees/:id'>,
      );
    }),
  ),

  http.patch(
    apiUrl('/hr/employees/:id'),
    withMock(async ({ request, params }) => {
      const { company, error } = guard(request, {
        company: true,
        module: 'hr',
        permission: 'hr:write',
      });
      if (error) return error;
      const body = await readBody(request, employeeSchema);
      if (body.error) return body.error;
      const user = companyUser(company.id, String(params.id));
      if (!user) return errorResponse(404, 'NOT_FOUND', 'Employee not found.');
      const record = employeeRecord(db(), user);
      Object.assign(record, body.data);
      save();
      return HttpResponse.json(
        toEmployeeDto(db(), user) satisfies ApiResponse<'PATCH /hr/employees/:id'>,
      );
    }),
  ),

  http.get(
    apiUrl('/hr/employees/:id/report'),
    withMock(({ request, params }) => {
      const { company, error } = guard(request, {
        company: true,
        module: 'hr',
        permission: 'hr:read',
      });
      if (error) return error;
      const user = companyUser(company.id, String(params.id));
      if (!user) return errorResponse(404, 'NOT_FOUND', 'Employee not found.');
      const range = reportRange(request);
      if (!range)
        return errorResponse(422, 'VALIDATION_ERROR', 'Invalid date range.', {
          from: 'Invalid date range.',
        });
      return HttpResponse.json(
        employeeReport(
          db(),
          user,
          range.from,
          range.to,
        ) satisfies ApiResponse<'GET /hr/employees/:id/report'>,
      );
    }),
  ),

  http.get(
    apiUrl('/hr/me'),
    withMock(({ request }) => {
      const { user, error } = guard(request, {
        company: true,
        module: 'hr',
        permission: 'profile:self',
      });
      if (error) return error;
      return HttpResponse.json(toEmployeeDto(db(), user) satisfies ApiResponse<'GET /hr/me'>);
    }),
  ),

  http.get(
    apiUrl('/reports/me'),
    withMock(({ request }) => {
      const { user, error } = guard(request, {
        company: true,
        module: 'hr',
        permission: 'profile:self',
      });
      if (error) return error;
      const range = reportRange(request);
      if (!range)
        return errorResponse(422, 'VALIDATION_ERROR', 'Invalid date range.', {
          from: 'Invalid date range.',
        });
      return HttpResponse.json(
        employeeReport(db(), user, range.from, range.to) satisfies ApiResponse<'GET /reports/me'>,
      );
    }),
  ),

  /* ------------------------------------------------------------------ documents */

  http.get(
    apiUrl('/hr/employees/:id/documents'),
    withMock(({ request, params }) => {
      const { company, error } = guard(request, {
        company: true,
        module: 'hr',
        permission: 'documents:read',
      });
      if (error) return error;
      const user = companyUser(company.id, String(params.id));
      if (!user) return errorResponse(404, 'NOT_FOUND', 'Employee not found.');
      return HttpResponse.json(
        documentsOf(user.id) satisfies ApiResponse<'GET /hr/employees/:id/documents'>,
      );
    }),
  ),

  http.post(
    apiUrl('/hr/employees/:id/documents'),
    withMock(async ({ request, params }) => {
      const {
        user: me,
        company,
        error,
      } = guard(request, {
        company: true,
        module: 'hr',
        permission: 'documents:write',
      });
      if (error) return error;
      const owner = companyUser(company.id, String(params.id));
      if (!owner) return errorResponse(404, 'NOT_FOUND', 'Employee not found.');
      const result = await storeUpload(request, company.id, owner, me);
      if (result.error) return result.error;
      return HttpResponse.json(
        toDocumentDto(result.doc) satisfies ApiResponse<'POST /hr/employees/:id/documents'>,
        { status: 201 },
      );
    }),
  ),

  http.get(
    apiUrl('/documents/me'),
    withMock(({ request }) => {
      const { user, error } = guard(request, {
        company: true,
        module: 'hr',
        permission: 'profile:self',
      });
      if (error) return error;
      return HttpResponse.json(documentsOf(user.id) satisfies ApiResponse<'GET /documents/me'>);
    }),
  ),

  http.post(
    apiUrl('/documents/me'),
    withMock(async ({ request }) => {
      const { user, company, error } = guard(request, {
        company: true,
        module: 'hr',
        permission: 'profile:self',
      });
      if (error) return error;
      const result = await storeUpload(request, company.id, user, user);
      if (result.error) return result.error;
      return HttpResponse.json(
        toDocumentDto(result.doc) satisfies ApiResponse<'POST /documents/me'>,
        {
          status: 201,
        },
      );
    }),
  ),

  http.get(
    apiUrl('/documents/:id/file'),
    withMock(async ({ request, params }) => {
      const { user, company, error } = guard(request, { company: true, module: 'hr' });
      if (error) return error;
      const doc = db().documents.find(
        (d) => d.id === String(params.id) && d.companyId === company.id,
      );
      const allowed =
        doc && (doc.ownerId === user.id || ROLE_PERMISSIONS[user.role].includes('documents:read'));
      if (!doc || !allowed) return errorResponse(404, 'NOT_FOUND', 'Document not found.');
      const blob = await getFile(doc.id);
      if (!blob) return errorResponse(404, 'NOT_FOUND', 'The file is no longer available.');
      return new HttpResponse(blob, {
        headers: {
          'Content-Type': doc.mimeType,
          'Content-Disposition': `attachment; filename="${encodeURIComponent(doc.name)}"`,
          'X-Content-Type-Options': 'nosniff',
        },
      });
    }),
  ),

  http.delete(
    apiUrl('/documents/:id'),
    withMock(async ({ request, params }) => {
      const { user, company, error } = guard(request, { company: true, module: 'hr' });
      if (error) return error;
      const state = db();
      const doc = state.documents.find(
        (d) => d.id === String(params.id) && d.companyId === company.id,
      );
      if (!doc) return errorResponse(404, 'NOT_FOUND', 'Document not found.');
      const canManage = ROLE_PERMISSIONS[user.role].includes('documents:write');
      // Someone else's document does not exist for you (no hint that the id is valid).
      if (!canManage && doc.ownerId !== user.id) {
        return errorResponse(404, 'NOT_FOUND', 'Document not found.');
      }
      // Employees may delete what they uploaded themselves; HR may delete any.
      if (!canManage && doc.uploadedBy !== user.id) {
        return errorResponse(403, 'PERMISSION_DENIED', 'You cannot delete this document.');
      }
      state.documents = state.documents.filter((d) => d.id !== doc.id);
      await deleteFile(doc.id);
      save();
      return new HttpResponse(null, { status: 204 });
    }),
  ),

  /* ------------------------------------------------------------------ leave */

  http.get(
    apiUrl('/leave'),
    withMock(({ request }) => {
      const { company, error } = guard(request, {
        company: true,
        module: 'hr',
        permission: 'hr:read',
      });
      if (error) return error;
      const status = new URL(request.url).searchParams.get('status');
      const valid = (LEAVE_STATUSES as readonly string[]).includes(status ?? '');
      const rows = db()
        .leaves.filter((l) => l.companyId === company.id && (!valid || l.status === status))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .map((l) => toLeaveDto(db(), l));
      return HttpResponse.json(rows satisfies ApiResponse<'GET /leave'>);
    }),
  ),

  http.post(
    apiUrl('/leave/:id/decide'),
    withMock(async ({ request, params }) => {
      const {
        user: me,
        company,
        error,
      } = guard(request, {
        company: true,
        module: 'hr',
        permission: 'leave:approve',
      });
      if (error) return error;
      const body = await readBody(request, decideSchema);
      if (body.error) return body.error;
      const leave = db().leaves.find(
        (l) => l.id === String(params.id) && l.companyId === company.id,
      );
      if (!leave) return errorResponse(404, 'NOT_FOUND', 'Leave request not found.');
      if (leave.status !== 'pending') {
        return errorResponse(409, 'NOT_PENDING', 'This request has already been decided.');
      }
      if (leave.userId === me.id) {
        return errorResponse(403, 'PERMISSION_DENIED', 'You cannot approve your own leave.');
      }
      leave.status = body.data.decision === 'approve' ? 'approved' : 'rejected';
      leave.decidedBy = me.id;
      leave.decisionNote = body.data.note ?? null;
      if (leave.status === 'approved') applyLeaveToAttendance(leave);
      save();
      return HttpResponse.json(
        toLeaveDto(db(), leave) satisfies ApiResponse<'POST /leave/:id/decide'>,
      );
    }),
  ),

  http.get(
    apiUrl('/leave/me'),
    withMock(({ request }) => {
      const { user, error } = guard(request, {
        company: true,
        module: 'hr',
        permission: 'leave:request',
      });
      if (error) return error;
      const rows = db()
        .leaves.filter((l) => l.userId === user.id)
        .sort((a, b) => b.from.localeCompare(a.from))
        .map((l) => toLeaveDto(db(), l));
      return HttpResponse.json(rows satisfies ApiResponse<'GET /leave/me'>);
    }),
  ),

  http.get(
    apiUrl('/leave/me/balance'),
    withMock(({ request }) => {
      const { user, company, error } = guard(request, {
        company: true,
        module: 'hr',
        permission: 'leave:request',
      });
      if (error) return error;
      return HttpResponse.json(
        leaveBalances(db(), company, user.id) satisfies ApiResponse<'GET /leave/me/balance'>,
      );
    }),
  ),

  http.post(
    apiUrl('/leave/me'),
    withMock(async ({ request }) => {
      const { user, company, error } = guard(request, {
        company: true,
        module: 'hr',
        permission: 'leave:request',
      });
      if (error) return error;
      const body = await readBody(request, leaveSchema);
      if (body.error) return body.error;
      const { type, from, to, reason } = body.data;
      const today = todayISO();
      if (from < addDays(today, -30) || to > addDays(today, 365)) {
        return errorResponse(422, 'VALIDATION_ERROR', 'Dates are out of range.', {
          from: 'Pick dates within the last 30 days or the next year.',
        });
      }
      if (to > addDays(from, 30)) {
        return errorResponse(422, 'VALIDATION_ERROR', 'A request can cover at most 31 days.', {
          to: 'A request can cover at most 31 days.',
        });
      }
      const days = workingDaysBetween(from, to);
      if (days === 0) {
        return errorResponse(422, 'NO_WORKING_DAYS', 'These dates are all weekends.', {
          to: 'These dates are all weekends.',
        });
      }
      const overlaps = db().leaves.some(
        (l) =>
          l.userId === user.id &&
          (l.status === 'pending' || l.status === 'approved') &&
          l.from <= to &&
          from <= l.to,
      );
      if (overlaps) {
        return errorResponse(422, 'OVERLAPPING_LEAVE', 'You already have leave on these dates.', {
          from: 'You already have leave on these dates.',
        });
      }
      const balance = leaveBalances(db(), company, user.id, from.slice(0, 4)).find(
        (b) => b.type === type,
      );
      if (balance?.remaining != null && days > balance.remaining) {
        return errorResponse(
          422,
          'INSUFFICIENT_BALANCE',
          `Only ${balance.remaining} day(s) left.`,
          {
            type: `Only ${balance.remaining} day(s) of ${type} leave left.`,
          },
        );
      }
      const leave = {
        id: newId('lv'),
        companyId: company.id,
        userId: user.id,
        type,
        from,
        to,
        days,
        reason,
        status: 'pending' as const,
        decidedBy: null,
        decisionNote: null,
        createdAt: new Date().toISOString(),
      };
      db().leaves.push(leave);
      save();
      return HttpResponse.json(toLeaveDto(db(), leave) satisfies ApiResponse<'POST /leave/me'>, {
        status: 201,
      });
    }),
  ),

  http.post(
    apiUrl('/leave/me/:id/cancel'),
    withMock(({ request, params }) => {
      const { user, error } = guard(request, {
        company: true,
        module: 'hr',
        permission: 'leave:request',
      });
      if (error) return error;
      const leave = db().leaves.find((l) => l.id === String(params.id) && l.userId === user.id);
      if (!leave) return errorResponse(404, 'NOT_FOUND', 'Leave request not found.');
      if (leave.status !== 'pending') {
        return errorResponse(409, 'NOT_PENDING', 'Only pending requests can be cancelled.');
      }
      leave.status = 'cancelled';
      save();
      return HttpResponse.json(
        toLeaveDto(db(), leave) satisfies ApiResponse<'POST /leave/me/:id/cancel'>,
      );
    }),
  ),
];
