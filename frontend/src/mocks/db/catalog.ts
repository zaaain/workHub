import {
  isModuleKey,
  MODULE_DEPENDENCIES,
  MODULE_PRICES,
  monthlyFee,
  SELLABLE_MODULE_KEYS,
  type CatalogModuleDto,
  type ModuleKey,
  type SuitePlanDto,
} from '@/types/contracts';

import type { MockCatalogModule, MockCompany, MockDb } from './types';

/** The catalog every new database starts with (list prices from the contracts). */
export function defaultCatalog(now: string): MockCatalogModule[] {
  const text: Record<(typeof SELLABLE_MODULE_KEYS)[number], [string, string]> = {
    team: ['Team Members', 'Users, roles and permissions for everyone in the company.'],
    hr: ['HR', 'Employee records, documents, leave requests and progress reports.'],
    attendance: ['Attendance', 'Check-in / check-out, late arrivals and daily reports.'],
    payroll: ['Payroll', 'Monthly payroll from attendance and leave, with PDF payslips.'],
    tasks: ['Task Board', 'Projects and a drag-and-drop board for every team.'],
    comms: ['Communication Hub', 'Announcements, group channels and direct messages.'],
    accounting: [
      'Accounting',
      'Chart of accounts, vouchers, customers, suppliers, banks and reports.',
    ],
  };
  return [
    ...SELLABLE_MODULE_KEYS.map((key) => ({
      key,
      name: text[key][0],
      description: text[key][1],
      price: MODULE_PRICES[key],
      status: 'published' as const,
      dependencies: MODULE_DEPENDENCIES[key].filter((d) => d !== 'core'),
      updatedAt: now,
    })),
    {
      key: 'inventory',
      name: 'Inventory',
      description: 'Stock items, warehouses and purchase orders.',
      price: 7000,
      status: 'published',
      dependencies: ['accounting'],
      updatedAt: now,
    },
    {
      key: 'crm',
      name: 'CRM',
      description: 'Leads, deals and a sales pipeline.',
      price: 6000,
      status: 'draft',
      dependencies: ['team'],
      updatedAt: now,
    },
  ];
}

/** Current price of each module, from the catalog. */
export function catalogPrices(db: MockDb): Record<string, number> {
  return Object.fromEntries(db.catalog.map((m) => [m.key, m.price]));
}

/** Shipped modules that are on sale: what the suite contains. */
export function suiteModules(db: MockDb): ModuleKey[] {
  return db.catalog
    .filter((m) => m.status === 'published' && isModuleKey(m.key))
    .map((m) => m.key as ModuleKey);
}

export function suiteDto(db: MockDb): SuitePlanDto {
  const modules = suiteModules(db);
  return {
    name: db.suite.name,
    price: db.suite.price,
    listPrice: monthlyFee(modules, catalogPrices(db)),
    modules,
  };
}

/** What a company pays per month for a plan + modules. */
export function feeFor(db: MockDb, plan: MockCompany['plan'], modules: readonly ModuleKey[]) {
  return plan === 'suite' ? db.suite.price : monthlyFee(modules, catalogPrices(db));
}

export function companyFee(db: MockDb, company: MockCompany): number {
  return feeFor(db, company.plan, company.enabledModules);
}

export function toCatalogDto(db: MockDb, entry: MockCatalogModule): CatalogModuleDto {
  return {
    ...entry,
    shipped: isModuleKey(entry.key),
    companies: db.companies.filter(
      (c) => c.status !== 'suspended' && (c.enabledModules as string[]).includes(entry.key),
    ).length,
  };
}
