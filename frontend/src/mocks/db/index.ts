import {
  ATTENDANCE_STATUSES,
  type AdminCompanyDetailDto,
  type AdminCompanyDto,
  type AttendanceRecordDto,
  type BillingStatus,
  type CompanyUserDto,
  type InvoiceDto,
  type InvoiceStatus,
  type LoginResponseDto,
  type SessionDto,
} from '@/types/contracts';
import { minutesBetween, todayISO } from '@/utils/date';

import { companyFee } from './catalog';
import { ROLE_PERMISSIONS } from './permissions';
import { backfillAttendance, createSeed, DB_VERSION } from './seed';

import type { MockAttendance, MockCompany, MockDb, MockInvoice, MockUser } from './types';

export { ROLE_PERMISSIONS } from './permissions';
export { DEMO_ACCOUNTS, MOCK_PASSWORD } from './seed';
export type * from './types';

/* ------------------------------------------------------------------------------------------ */
/* Storage: the mock "database" lives in memory and, in the browser, in localStorage so data   */
/* created in the UI (companies, users, check-ins) survives a reload. Tests never persist.     */
/* ------------------------------------------------------------------------------------------ */

const DB_KEY = 'workhub.mock.db';
const persist = import.meta.env.MODE !== 'test';

function load(): MockDb {
  if (persist) {
    try {
      const raw = localStorage.getItem(DB_KEY);
      if (raw) {
        const stored = JSON.parse(raw) as MockDb;
        if (stored.version === DB_VERSION) {
          backfillAttendance(stored);
          return stored;
        }
      }
    } catch {
      /* corrupt or unavailable: reseed */
    }
  }
  return createSeed();
}

let state: MockDb = load();

export function db(): MockDb {
  return state;
}

/** Call after every write. */
export function save(): void {
  if (!persist) return;
  try {
    localStorage.setItem(DB_KEY, JSON.stringify(state));
  } catch {
    /* quota or private mode: keep in memory */
  }
}

/** Throw away every change and start from the seed again. */
export function resetDb(): void {
  state = createSeed();
  save();
}

export function newId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

/* ------------------------------------------------------------------------------------------ */
/* Lookups                                                                                     */
/* ------------------------------------------------------------------------------------------ */

export function findUserByEmail(email: string): MockUser | undefined {
  return state.users.find((u) => u.email.toLowerCase() === email.trim().toLowerCase());
}

export function findUserById(id: string): MockUser | undefined {
  return state.users.find((u) => u.id === id);
}

export function findCompany(id: string | undefined): MockCompany | undefined {
  return id ? state.companies.find((c) => c.id === id) : undefined;
}

/** Users of a company that have not been deleted. */
export function companyUsers(companyId: string): MockUser[] {
  return state.users.filter((u) => u.companyId === companyId && !u.deletedAt);
}

/** A (not deleted) user of the given company, or undefined (tenant isolation). */
export function companyUser(companyId: string, userId: string): MockUser | undefined {
  return companyUsers(companyId).find((u) => u.id === userId);
}

export function userName(id: string | null | undefined): string {
  return (id ? state.users.find((u) => u.id === id)?.name : undefined) ?? '—';
}

/* ------------------------------------------------------------------------------------------ */
/* Tokens                                                                                      */
/* ------------------------------------------------------------------------------------------ */

const ACCESS_TTL_MS = 15 * 60 * 1000;
const REFRESH_KEY = 'workhub.mock.refreshSession';

/** Per-user epoch: bumping it invalidates every outstanding access token (dev tool). */
const tokenEpoch = new Map<string, number>();

export function issueAccessToken(user: MockUser): string {
  const epoch = tokenEpoch.get(user.id) ?? 0;
  return `mock.${user.id}.${epoch}.${Date.now() + ACCESS_TTL_MS}`;
}

export function verifyAccessToken(header: string | null): MockUser | null {
  const token = header?.replace(/^Bearer\s+/i, '');
  if (!token) return null;
  const [prefix, userId, epoch, expiresAt] = token.split('.');
  if (prefix !== 'mock' || !userId || epoch === undefined || !expiresAt) return null;
  if (Number(expiresAt) < Date.now()) return null;
  if (Number(epoch) !== (tokenEpoch.get(userId) ?? 0)) return null;
  const user = findUserById(userId);
  return user?.status === 'active' ? user : null;
}

export function expireAccessTokens(userId: string) {
  tokenEpoch.set(userId, (tokenEpoch.get(userId) ?? 0) + 1);
}

/*
 * Refresh "cookie". A real backend sets an httpOnly cookie the JS app cannot read.
 * MSW cannot create httpOnly cookies, so the MOCK layer keeps the session in sessionStorage.
 * Application code never touches this key.
 */
let memoryRefresh: string | null = null;
export const refreshCookie = {
  get(): string | null {
    try {
      return sessionStorage.getItem(REFRESH_KEY);
    } catch {
      return memoryRefresh;
    }
  },
  set(userId: string) {
    memoryRefresh = userId;
    try {
      sessionStorage.setItem(REFRESH_KEY, userId);
    } catch {
      /* node */
    }
  },
  clear() {
    memoryRefresh = null;
    try {
      sessionStorage.removeItem(REFRESH_KEY);
    } catch {
      /* node */
    }
  },
};

/* ------------------------------------------------------------------------------------------ */
/* Record -> DTO                                                                               */
/* ------------------------------------------------------------------------------------------ */

export function publicUser(user: MockUser) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    ...(user.avatarUrl ? { avatarUrl: user.avatarUrl } : {}),
    ...(user.phone ? { phone: user.phone } : {}),
  };
}

export function sessionFor(user: MockUser): SessionDto {
  const company = findCompany(user.companyId);
  return {
    user: publicUser(user),
    role: user.role,
    permissions: ROLE_PERMISSIONS[user.role],
    ...(company
      ? {
          company: {
            id: company.id,
            name: company.name,
            slug: company.slug,
            branding: company.branding,
            enabledModules: company.enabledModules,
          },
        }
      : {}),
  };
}

export function loginResponseFor(user: MockUser): LoginResponseDto {
  return { accessToken: issueAccessToken(user), ...sessionFor(user) };
}

export function toCompanyUserDto(user: MockUser): CompanyUserDto {
  return {
    ...publicUser(user),
    role: user.role,
    status: user.status,
    createdAt: user.createdAt,
  };
}

export function toAttendanceDto(record: MockAttendance): AttendanceRecordDto {
  return {
    id: record.id,
    userId: record.userId,
    userName: findUserById(record.userId)?.name ?? '—',
    date: record.date,
    checkIn: record.checkIn,
    checkOut: record.checkOut,
    status: ATTENDANCE_STATUSES.includes(record.status) ? record.status : 'present',
    minutesWorked: minutesBetween(record.checkIn, record.checkOut),
  };
}

export function invoiceStatus(invoice: MockInvoice, today: string = todayISO()): InvoiceStatus {
  if (invoice.paidAt) return 'paid';
  return invoice.dueDate < today ? 'overdue' : 'due';
}

export function toInvoiceDto(invoice: MockInvoice): InvoiceDto {
  return {
    ...invoice,
    companyName: findCompany(invoice.companyId)?.name ?? '—',
    status: invoiceStatus(invoice),
  };
}

function billingStatus(companyId: string): BillingStatus {
  const statuses = state.invoices
    .filter((i) => i.companyId === companyId)
    .map((i) => invoiceStatus(i));
  if (statuses.length === 0) return 'none';
  if (statuses.includes('overdue')) return 'overdue';
  if (statuses.includes('due')) return 'due';
  return 'paid';
}

export function toAdminCompanyDto(company: MockCompany): AdminCompanyDto {
  return {
    id: company.id,
    name: company.name,
    slug: company.slug,
    status: company.status,
    plan: company.plan,
    users: state.users.filter(
      (u) => u.companyId === company.id && u.status === 'active' && !u.deletedAt,
    ).length,
    enabledModules: company.enabledModules,
    monthlyFee: companyFee(state, company),
    billingStatus: billingStatus(company.id),
    createdAt: company.createdAt,
  };
}

export function toAdminCompanyDetailDto(company: MockCompany): AdminCompanyDetailDto {
  const admin = state.users.find(
    (u) => u.companyId === company.id && u.role === 'COMPANY_ADMIN' && !u.deletedAt,
  );
  return {
    ...toAdminCompanyDto(company),
    branding: company.branding,
    admin: admin ? { name: admin.name, email: admin.email } : null,
    invoices: state.invoices
      .filter((i) => i.companyId === company.id)
      .sort((a, b) => b.period.localeCompare(a.period))
      .map(toInvoiceDto),
  };
}
