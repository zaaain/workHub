import { http, HttpResponse } from 'msw';
import { z } from 'zod';

import {
  db,
  findCompany,
  findUserByEmail,
  invoiceStatus,
  newId,
  save,
  toAdminCompanyDetailDto,
  toAdminCompanyDto,
  toInvoiceDto,
  type MockCompany,
} from '@/mocks/db';
import { brandingFor, makeInvoice } from '@/mocks/db/seed';
import {
  COMPANY_STATUSES,
  INVOICE_STATUSES,
  invalidModuleSelection,
  monthlyFee,
  PLATFORM_ROLES,
  SELLABLE_MODULE_KEYS,
  type ApiResponse,
  type ModuleKey,
  type SellableModuleKey,
} from '@/types/contracts';
import { addMonths, monthOf, todayISO } from '@/utils/date';

import { apiUrl, errorResponse, guard, readBody, withMock } from './utils';

const platform = { roles: PLATFORM_ROLES };

const modulesSchema = z.array(z.enum(SELLABLE_MODULE_KEYS));

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name is too short').max(80),
  slug: z
    .string()
    .trim()
    .regex(/^[a-z0-9](?:[a-z0-9-]{0,28}[a-z0-9])?$/, 'Use lowercase letters, numbers and dashes'),
  primaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Use a hex colour like #0284c7'),
  status: z.enum(['trial', 'active']),
  enabledModules: modulesSchema,
  admin: z.object({
    name: z.string().trim().min(2, 'Name is too short'),
    email: z.email('Enter a valid email address'),
    password: z.string().min(8, 'Must be at least 8 characters'),
  }),
});

const updateSchema = z.object({
  status: z.enum(COMPANY_STATUSES).optional(),
  enabledModules: modulesSchema.optional(),
});

function withCore(modules: readonly SellableModuleKey[]): ModuleKey[] {
  return ['core', ...SELLABLE_MODULE_KEYS.filter((m) => modules.includes(m))];
}

function dependencyError(modules: ModuleKey[]) {
  const problems = invalidModuleSelection(modules);
  if (problems.length === 0) return null;
  const message = problems.map((p) => `${p.module} needs ${p.missing.join(', ')}`).join('; ');
  return errorResponse(422, 'MODULE_DEPENDENCY', `Missing module dependencies: ${message}.`, {
    enabledModules: `Missing module dependencies: ${message}.`,
  });
}

/** Keep this month's invoice in line with the company's modules and status. */
function syncCurrentInvoice(company: MockCompany) {
  const period = monthOf();
  const invoice = db().invoices.find((i) => i.companyId === company.id && i.period === period);
  if (invoice) {
    if (!invoice.paidAt) {
      invoice.amount = monthlyFee(company.enabledModules);
      invoice.modules = [...company.enabledModules];
    }
  } else if (company.status === 'active') {
    db().invoices.push(makeInvoice(company, period, null));
  }
}

export const adminHandlers = [
  http.get(
    apiUrl('/admin/dashboard'),
    withMock(({ request }) => {
      const { error } = guard(request, platform);
      if (error) return error;
      const { companies, users, invoices } = db();
      const count = (s: string) => companies.filter((c) => c.status === s).length;
      const unpaid = invoices.filter((i) => !i.paidAt);
      const thisMonth = monthOf();
      const revenueByMonth = Array.from({ length: 6 }, (_, k) => {
        const period = addMonths(thisMonth, k - 5);
        const ofMonth = invoices.filter((i) => i.period === period);
        return {
          period,
          billed: ofMonth.reduce((s, i) => s + i.amount, 0),
          collected: ofMonth.filter((i) => i.paidAt).reduce((s, i) => s + i.amount, 0),
        };
      });
      const live = companies.filter((c) => c.status !== 'suspended');
      return HttpResponse.json({
        companies: {
          total: companies.length,
          active: count('active'),
          trial: count('trial'),
          suspended: count('suspended'),
        },
        users: users.filter((u) => u.companyId && u.status === 'active').length,
        mrr: companies
          .filter((c) => c.status === 'active')
          .reduce((s, c) => s + monthlyFee(c.enabledModules), 0),
        outstanding: unpaid.reduce((s, i) => s + i.amount, 0),
        overdueInvoices: unpaid.filter((i) => invoiceStatus(i) === 'overdue').length,
        revenueByMonth,
        moduleAdoption: SELLABLE_MODULE_KEYS.map((module) => ({
          module,
          companies: live.filter((c) => c.enabledModules.includes(module)).length,
        })),
        recentCompanies: [...companies]
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
          .slice(0, 5)
          .map(toAdminCompanyDto),
      } satisfies ApiResponse<'GET /admin/dashboard'>);
    }),
  ),

  http.get(
    apiUrl('/admin/companies'),
    withMock(({ request }) => {
      const { error } = guard(request, { ...platform, permission: 'companies:read' });
      if (error) return error;
      const rows = [...db().companies]
        .sort((a, b) => a.name.localeCompare(b.name))
        .map(toAdminCompanyDto);
      return HttpResponse.json(rows satisfies ApiResponse<'GET /admin/companies'>);
    }),
  ),

  http.post(
    apiUrl('/admin/companies'),
    withMock(async ({ request }) => {
      const { error } = guard(request, { ...platform, permission: 'companies:write' });
      if (error) return error;
      const body = await readBody(request, registerSchema);
      if (body.error) return body.error;
      const input = body.data;
      if (db().companies.some((c) => c.slug === input.slug)) {
        return errorResponse(409, 'SLUG_TAKEN', 'This slug is already used by another company.', {
          slug: 'This slug is already used by another company.',
        });
      }
      if (findUserByEmail(input.admin.email)) {
        return errorResponse(409, 'EMAIL_TAKEN', 'This email is already registered.', {
          'admin.email': 'This email is already registered.',
        });
      }
      const enabledModules = withCore(input.enabledModules);
      const depError = dependencyError(enabledModules);
      if (depError) return depError;

      const today = todayISO();
      const company: MockCompany = {
        id: newId('cmp'),
        name: input.name,
        slug: input.slug,
        status: input.status,
        branding: brandingFor(input.name, input.primaryColor.toLowerCase()),
        enabledModules,
        createdAt: today,
      };
      db().companies.push(company);
      db().users.push({
        id: newId('usr'),
        name: input.admin.name,
        email: input.admin.email.toLowerCase(),
        role: 'COMPANY_ADMIN',
        companyId: company.id,
        password: input.admin.password,
        status: 'active',
        createdAt: today,
      });
      syncCurrentInvoice(company);
      save();
      return HttpResponse.json(
        toAdminCompanyDetailDto(company) satisfies ApiResponse<'POST /admin/companies'>,
        { status: 201 },
      );
    }),
  ),

  http.get(
    apiUrl('/admin/companies/:id'),
    withMock(({ request, params }) => {
      const { error } = guard(request, { ...platform, permission: 'companies:read' });
      if (error) return error;
      const company = findCompany(String(params.id));
      if (!company) return errorResponse(404, 'NOT_FOUND', 'Company not found.');
      return HttpResponse.json(
        toAdminCompanyDetailDto(company) satisfies ApiResponse<'GET /admin/companies/:id'>,
      );
    }),
  ),

  http.patch(
    apiUrl('/admin/companies/:id'),
    withMock(async ({ request, params }) => {
      const body = await readBody(request, updateSchema);
      const needs = body.data?.enabledModules ? 'modules:manage' : 'companies:write';
      const { error } = guard(request, { ...platform, permission: needs });
      if (error) return error;
      if (body.error) return body.error;
      const company = findCompany(String(params.id));
      if (!company) return errorResponse(404, 'NOT_FOUND', 'Company not found.');
      if (body.data.enabledModules) {
        const enabledModules = withCore(body.data.enabledModules);
        const depError = dependencyError(enabledModules);
        if (depError) return depError;
        company.enabledModules = enabledModules;
      }
      if (body.data.status) company.status = body.data.status;
      syncCurrentInvoice(company);
      save();
      return HttpResponse.json(
        toAdminCompanyDetailDto(company) satisfies ApiResponse<'PATCH /admin/companies/:id'>,
      );
    }),
  ),

  http.get(
    apiUrl('/admin/invoices'),
    withMock(({ request }) => {
      const { error } = guard(request, { ...platform, permission: 'billing:read' });
      if (error) return error;
      const status = new URL(request.url).searchParams.get('status');
      const rows = db()
        .invoices.map(toInvoiceDto)
        .filter(
          (i) =>
            !status ||
            !(INVOICE_STATUSES as readonly string[]).includes(status) ||
            i.status === status,
        )
        .sort(
          (a, b) => b.period.localeCompare(a.period) || a.companyName.localeCompare(b.companyName),
        );
      return HttpResponse.json(rows satisfies ApiResponse<'GET /admin/invoices'>);
    }),
  ),

  http.post(
    apiUrl('/admin/invoices/:id/pay'),
    withMock(({ request, params }) => {
      const { error } = guard(request, { ...platform, permission: 'billing:write' });
      if (error) return error;
      const invoice = db().invoices.find((i) => i.id === String(params.id));
      if (!invoice) return errorResponse(404, 'NOT_FOUND', 'Invoice not found.');
      if (invoice.paidAt)
        return errorResponse(409, 'ALREADY_PAID', 'This invoice is already paid.');
      invoice.paidAt = new Date().toISOString();
      save();
      return HttpResponse.json(
        toInvoiceDto(invoice) satisfies ApiResponse<'POST /admin/invoices/:id/pay'>,
      );
    }),
  ),
];
