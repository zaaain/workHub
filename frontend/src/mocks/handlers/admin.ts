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
  type MockModuleRequest,
} from '@/mocks/db';
import { companyFee, feeFor, suiteDto, suiteModules, toCatalogDto } from '@/mocks/db/catalog';
import { ensureChart } from '@/mocks/db/ledger';
import { brandingFor, defaultSettings, makeInvoice } from '@/mocks/db/seed';
import { defaultChannels } from '@/mocks/db/seedComms';
import {
  BILLING_PLANS,
  CATALOG_STATUSES,
  COMPANY_STATUSES,
  INVOICE_STATUSES,
  invalidModuleSelection,
  isModuleActive,
  isModuleKey,
  MODULE_DEPENDENCIES,
  MODULE_REQUEST_STATUSES,
  PLATFORM_ROLES,
  SELLABLE_MODULE_KEYS,
  type ApiResponse,
  type ModuleKey,
  type ModuleRequestDto,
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
  plan: z.enum(BILLING_PLANS),
  enabledModules: modulesSchema,
  admin: z.object({
    name: z.string().trim().min(2, 'Name is too short'),
    email: z.email('Enter a valid email address'),
    password: z.string().min(8, 'Must be at least 8 characters'),
  }),
});

const updateSchema = z.object({
  status: z.enum(COMPANY_STATUSES).optional(),
  plan: z.enum(BILLING_PLANS).optional(),
  enabledModules: modulesSchema.optional(),
});

const keySchema = z
  .string()
  .trim()
  .regex(/^[a-z][a-z0-9-]{1,23}$/, 'Use 2–24 lowercase letters, numbers and dashes');

const catalogCreateSchema = z.object({
  key: keySchema,
  name: z.string().trim().min(2, 'Name is too short').max(60),
  description: z.string().trim().max(300),
  price: z.number().int().min(0).max(10_000_000),
  dependencies: z.array(keySchema).max(10),
});

const catalogUpdateSchema = z.object({
  name: z.string().trim().min(2).max(60).optional(),
  description: z.string().trim().max(300).optional(),
  price: z.number().int().min(0).max(10_000_000).optional(),
  status: z.enum(CATALOG_STATUSES).optional(),
  dependencies: z.array(keySchema).max(10).optional(),
});

const suiteSchema = z.object({
  name: z.string().trim().min(2).max(60),
  price: z.number().int().min(0).max(10_000_000),
});

const decideSchema = z.object({
  decision: z.enum(['approve', 'reject']),
  note: z.string().trim().max(500).optional(),
});

export function withCore(modules: readonly string[]): ModuleKey[] {
  return ['core', ...SELLABLE_MODULE_KEYS.filter((m) => modules.includes(m))];
}

/** Modules for a plan: the suite switches on every shipped module on sale. */
export function modulesForPlan(plan: 'modular' | 'suite', modules: readonly string[]): ModuleKey[] {
  return plan === 'suite' ? withCore(suiteModules(db())) : withCore(modules);
}

/** Data a newly enabled module needs (chart of accounts, default channels). */
export function provisionModules(company: MockCompany) {
  const state = db();
  if (isModuleActive('accounting', company.enabledModules)) ensureChart(state, company);
  if (
    isModuleActive('comms', company.enabledModules) &&
    !state.channels.some((c) => c.companyId === company.id)
  ) {
    state.channels.push(...defaultChannels(company.id, new Date().toISOString()));
  }
}

export function toModuleRequestDto(r: MockModuleRequest): ModuleRequestDto {
  return {
    id: r.id,
    companyId: r.companyId,
    companyName: findCompany(r.companyId)?.name ?? '—',
    requestedBy: db().users.find((u) => u.id === r.requestedBy)?.name ?? '—',
    plan: r.plan,
    modules: r.modules.filter((m) => m !== 'core'),
    monthlyFee: feeFor(db(), r.plan, r.modules),
    note: r.note,
    status: r.status,
    decisionNote: r.decisionNote,
    createdAt: r.createdAt,
    decidedAt: r.decidedAt,
  };
}

function dependencyError(modules: ModuleKey[]) {
  const problems = invalidModuleSelection(modules);
  if (problems.length === 0) return null;
  const message = problems.map((p) => `${p.module} needs ${p.missing.join(', ')}`).join('; ');
  return errorResponse(422, 'MODULE_DEPENDENCY', `Missing module dependencies: ${message}.`, {
    enabledModules: `Missing module dependencies: ${message}.`,
  });
}

/** Keep this month's invoice in line with the company's plan, modules and status. */
export function syncCurrentInvoice(company: MockCompany) {
  const period = monthOf();
  const invoice = db().invoices.find((i) => i.companyId === company.id && i.period === period);
  if (invoice) {
    if (!invoice.paidAt) {
      invoice.amount = companyFee(db(), company);
      invoice.modules = [...company.enabledModules];
    }
  } else if (company.status === 'active') {
    db().invoices.push(makeInvoice(company, period, null, companyFee(db(), company)));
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
          .reduce((s, c) => s + companyFee(db(), c), 0),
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
        pendingRequests: db().moduleRequests.filter((r) => r.status === 'pending').length,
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
      const enabledModules = modulesForPlan(input.plan, input.enabledModules);
      const depError = dependencyError(enabledModules);
      if (depError) return depError;

      const today = todayISO();
      const company: MockCompany = {
        id: newId('cmp'),
        name: input.name,
        slug: input.slug,
        status: input.status,
        plan: input.plan,
        branding: brandingFor(input.name, input.primaryColor.toLowerCase()),
        enabledModules,
        settings: defaultSettings(),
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
      provisionModules(company);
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
      const needs =
        body.data?.enabledModules || body.data?.plan ? 'modules:manage' : 'companies:write';
      const { error } = guard(request, { ...platform, permission: needs });
      if (error) return error;
      if (body.error) return body.error;
      const company = findCompany(String(params.id));
      if (!company) return errorResponse(404, 'NOT_FOUND', 'Company not found.');
      if (body.data.enabledModules || body.data.plan) {
        const plan = body.data.plan ?? company.plan;
        const enabledModules = modulesForPlan(
          plan,
          body.data.enabledModules ?? company.enabledModules,
        );
        const depError = dependencyError(enabledModules);
        if (depError) return depError;
        company.plan = plan;
        company.enabledModules = enabledModules;
      }
      if (body.data.status) company.status = body.data.status;
      provisionModules(company);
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

  /* ------------------------------------------------------------------ module catalog */

  http.get(
    apiUrl('/admin/catalog'),
    withMock(({ request }) => {
      const { error } = guard(request, { ...platform, permission: 'companies:read' });
      if (error) return error;
      const state = db();
      return HttpResponse.json({
        modules: state.catalog.map((m) => toCatalogDto(state, m)),
        suite: suiteDto(state),
      } satisfies ApiResponse<'GET /admin/catalog'>);
    }),
  ),

  http.post(
    apiUrl('/admin/catalog'),
    withMock(async ({ request }) => {
      const { error } = guard(request, { ...platform, permission: 'modules:manage' });
      if (error) return error;
      const body = await readBody(request, catalogCreateSchema);
      if (body.error) return body.error;
      const state = db();
      if (state.catalog.some((m) => m.key === body.data.key) || body.data.key === 'core') {
        return errorResponse(409, 'KEY_TAKEN', 'A module with this key already exists.', {
          key: 'A module with this key already exists.',
        });
      }
      const unknown = body.data.dependencies.filter((d) => !state.catalog.some((m) => m.key === d));
      if (unknown.length > 0) {
        return errorResponse(422, 'VALIDATION_ERROR', 'Unknown dependency.', {
          dependencies: `Unknown: ${unknown.join(', ')}`,
        });
      }
      const entry = {
        ...body.data,
        // Shipped modules keep the dependencies their code needs.
        dependencies: isModuleKey(body.data.key)
          ? MODULE_DEPENDENCIES[body.data.key].filter((d) => d !== 'core')
          : body.data.dependencies,
        status: 'draft' as const,
        updatedAt: new Date().toISOString(),
      };
      state.catalog.push(entry);
      save();
      return HttpResponse.json(
        toCatalogDto(state, entry) satisfies ApiResponse<'POST /admin/catalog'>,
        { status: 201 },
      );
    }),
  ),

  http.patch(
    apiUrl('/admin/catalog/:key'),
    withMock(async ({ request, params }) => {
      const { error } = guard(request, { ...platform, permission: 'modules:manage' });
      if (error) return error;
      const body = await readBody(request, catalogUpdateSchema);
      if (body.error) return body.error;
      const state = db();
      const entry = state.catalog.find((m) => m.key === String(params.key));
      if (!entry) return errorResponse(404, 'NOT_FOUND', 'Module not found.');
      const inUse = state.companies.some((c) => (c.enabledModules as string[]).includes(entry.key));
      if (body.data.status === 'retired' && inUse) {
        return errorResponse(409, 'MODULE_IN_USE', 'Companies still use this module.', {
          status: 'Companies still use this module. Switch it off for them first.',
        });
      }
      const { dependencies, ...rest } = body.data;
      Object.assign(entry, rest, { updatedAt: new Date().toISOString() });
      if (dependencies && !isModuleKey(entry.key)) entry.dependencies = dependencies;
      // Prices changed: unpaid invoices for this month follow.
      for (const c of state.companies) syncCurrentInvoice(c);
      save();
      return HttpResponse.json(
        toCatalogDto(state, entry) satisfies ApiResponse<'PATCH /admin/catalog/:key'>,
      );
    }),
  ),

  http.put(
    apiUrl('/admin/catalog/suite'),
    withMock(async ({ request }) => {
      const { error } = guard(request, { ...platform, permission: 'modules:manage' });
      if (error) return error;
      const body = await readBody(request, suiteSchema);
      if (body.error) return body.error;
      const state = db();
      state.suite = body.data;
      for (const c of state.companies) syncCurrentInvoice(c);
      save();
      return HttpResponse.json(suiteDto(state) satisfies ApiResponse<'PUT /admin/catalog/suite'>);
    }),
  ),

  http.get(
    apiUrl('/admin/module-requests'),
    withMock(({ request }) => {
      const { error } = guard(request, { ...platform, permission: 'companies:read' });
      if (error) return error;
      const status = new URL(request.url).searchParams.get('status');
      const valid = (MODULE_REQUEST_STATUSES as readonly string[]).includes(status ?? '');
      const rows = db()
        .moduleRequests.filter((r) => !valid || r.status === status)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .map(toModuleRequestDto);
      return HttpResponse.json(rows satisfies ApiResponse<'GET /admin/module-requests'>);
    }),
  ),

  http.post(
    apiUrl('/admin/module-requests/:id/decide'),
    withMock(async ({ request, params }) => {
      const { error } = guard(request, { ...platform, permission: 'modules:manage' });
      if (error) return error;
      const body = await readBody(request, decideSchema);
      if (body.error) return body.error;
      const req = db().moduleRequests.find((r) => r.id === String(params.id));
      if (!req) return errorResponse(404, 'NOT_FOUND', 'Request not found.');
      if (req.status !== 'pending') {
        return errorResponse(409, 'NOT_PENDING', 'This request has already been decided.');
      }
      const company = findCompany(req.companyId);
      if (!company) return errorResponse(404, 'NOT_FOUND', 'Company not found.');
      if (body.data.decision === 'approve') {
        const modules = modulesForPlan(req.plan, req.modules);
        const depError = dependencyError(modules);
        if (depError) return depError;
        company.plan = req.plan;
        company.enabledModules = modules;
        provisionModules(company);
        syncCurrentInvoice(company);
      }
      req.status = body.data.decision === 'approve' ? 'approved' : 'rejected';
      req.decisionNote = body.data.note ?? null;
      req.decidedAt = new Date().toISOString();
      save();
      return HttpResponse.json(
        toModuleRequestDto(req) satisfies ApiResponse<'POST /admin/module-requests/:id/decide'>,
      );
    }),
  ),
];
