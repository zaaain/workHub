/*
 * WorkHub API contracts — KEEP IDENTICAL in both projects:
 *   frontend/src/types/contracts/  <->  backend/src/common/contracts/
 * Change both in the same piece of work and bump CONTRACTS_VERSION (version.ts).
 * Long term the backend publishes an OpenAPI spec and the frontend generates these types from it.
 */

import type { BillingPlan } from './catalog.js';
import type { ModuleKey, SellableModuleKey } from './modules.js';
import type { Permission } from './permissions.js';
import type { Role } from './roles.js';

export interface UserDto {
  id: string;
  name: string;
  email: string;
  avatarUrl?: string;
  phone?: string;
}

export interface BrandingDto {
  logoUrl: string;
  primaryColor: string;
}

export interface CompanyDto {
  id: string;
  name: string;
  slug: string;
  branding: BrandingDto;
  enabledModules: ModuleKey[];
}

export interface LoginRequestDto {
  email: string;
  password: string;
}

/** Shared shape returned by /auth/login, /auth/me. */
export interface SessionDto {
  user: UserDto;
  role: Role;
  permissions: Permission[];
  company?: CompanyDto;
}

export interface LoginResponseDto extends SessionDto {
  accessToken: string;
}

export interface RefreshResponseDto {
  accessToken: string;
}

export type MeResponseDto = SessionDto;

export interface ForgotPasswordRequestDto {
  email: string;
}

export interface ResetPasswordRequestDto {
  token: string;
  password: string;
}

export interface ApiErrorDto {
  status: number;
  code: string;
  message: string;
  fields?: Record<string, string>;
}

/** Generic success body for commands with nothing to return. */
export interface OkResponseDto {
  ok: true;
}

// ---------------------------------------------------------------- profile (any signed-in user)

export interface UpdateProfileRequestDto {
  name: string;
  phone?: string;
}

export interface ChangePasswordRequestDto {
  currentPassword: string;
  newPassword: string;
}

// ---------------------------------------------------------------- company users (tenant-scoped)

export const USER_STATUSES = ['active', 'inactive'] as const;
export type UserStatus = (typeof USER_STATUSES)[number];

/** A user of the caller's own company (`GET /users`). */
export interface CompanyUserDto {
  id: string;
  name: string;
  email: string;
  phone?: string;
  role: Role;
  status: UserStatus;
  /** ISO date (YYYY-MM-DD). */
  createdAt: string;
}

/** `GET /directory`: who works at the company (any signed-in company user). */
export interface DirectoryEntryDto {
  id: string;
  name: string;
  role: Role;
  avatarUrl?: string;
}

export interface CreateUserRequestDto {
  name: string;
  email: string;
  phone?: string;
  role: Role;
  password: string;
}

export interface UpdateUserRequestDto {
  name?: string;
  phone?: string;
  role?: Role;
  status?: UserStatus;
}

// ---------------------------------------------------------------- attendance (tenant-scoped)

export const ATTENDANCE_STATUSES = ['present', 'late', 'absent', 'leave'] as const;
export type AttendanceStatus = (typeof ATTENDANCE_STATUSES)[number];

export interface AttendanceRecordDto {
  id: string;
  userId: string;
  userName: string;
  /** ISO date (YYYY-MM-DD) in the company's timezone. */
  date: string;
  /** ISO date-time, or null if not checked in / out. */
  checkIn: string | null;
  checkOut: string | null;
  status: AttendanceStatus;
  minutesWorked: number;
}

// ---------------------------------------------------------------- dashboards

export interface DailyAttendanceDto {
  /** ISO date (YYYY-MM-DD). */
  date: string;
  present: number;
  late: number;
  absent: number;
}

/** `GET /dashboard/company`: the company portal's home page. */
export interface CompanyDashboardDto {
  totalUsers: number;
  activeUsers: number;
  presentToday: number;
  lateToday: number;
  absentToday: number;
  last7Days: DailyAttendanceDto[];
  usersByRole: { role: Role; count: number }[];
  /** Present only when the module is active for the company. */
  tasks?: { open: number; overdue: number; doneThisWeek: number };
  leave?: { pending: number; onLeaveToday: number };
  payroll?: { lastPeriod: string; net: number; status: 'draft' | 'finalized' | 'paid' } | null;
  accounting?: { cash: number; debtors: number; creditors: number };
}

/** `GET /dashboard/me`: the employee portal's home page. */
export interface EmployeeDashboardDto {
  today: AttendanceRecordDto | null;
  month: { present: number; late: number; absent: number; leave: number; minutesWorked: number };
  last7Days: { date: string; minutesWorked: number; status: AttendanceStatus | null }[];
  /** Present only when the module is active for the company. */
  tasks?: { open: number; dueThisWeek: number; done: number };
  leave?: { remaining: number; pending: number };
  latestPayslip?: { id: string; period: string; net: number } | null;
}

// ---------------------------------------------------------------- platform (Super Admin)

export const COMPANY_STATUSES = ['active', 'trial', 'suspended'] as const;
export type CompanyStatus = (typeof COMPANY_STATUSES)[number];

export const INVOICE_STATUSES = ['paid', 'due', 'overdue'] as const;
export type InvoiceStatus = (typeof INVOICE_STATUSES)[number];

/** `none` = nothing billed yet (e.g. a trial company). */
export type BillingStatus = InvoiceStatus | 'none';

/** Row returned by `GET /admin/companies` (platform roles only). */
export interface AdminCompanyDto {
  id: string;
  name: string;
  slug: string;
  status: CompanyStatus;
  users: number;
  plan: BillingPlan;
  enabledModules: ModuleKey[];
  /** What the company pays per month (PKR): its modules' prices, or the suite price. */
  monthlyFee: number;
  billingStatus: BillingStatus;
  /** ISO date (YYYY-MM-DD). */
  createdAt: string;
}

export interface InvoiceDto {
  id: string;
  companyId: string;
  companyName: string;
  /** Billing month, `YYYY-MM`. */
  period: string;
  /** PKR. */
  amount: number;
  modules: ModuleKey[];
  status: InvoiceStatus;
  /** ISO date (YYYY-MM-DD). */
  dueDate: string;
  /** ISO date-time, or null while unpaid. */
  paidAt: string | null;
}

/** `GET /admin/companies/:id`. */
export interface AdminCompanyDetailDto extends AdminCompanyDto {
  branding: BrandingDto;
  admin: { name: string; email: string } | null;
  invoices: InvoiceDto[];
}

export interface RegisterCompanyRequestDto {
  name: string;
  slug: string;
  primaryColor: string;
  status: Exclude<CompanyStatus, 'suspended'>;
  /** `suite` switches on every shipped module (enabledModules is then ignored). */
  plan: BillingPlan;
  enabledModules: SellableModuleKey[];
  /** The company's first COMPANY_ADMIN user. */
  admin: { name: string; email: string; password: string };
}

export interface UpdateCompanyRequestDto {
  status?: CompanyStatus;
  plan?: BillingPlan;
  enabledModules?: SellableModuleKey[];
}

/** `GET /admin/dashboard`. */
export interface PlatformDashboardDto {
  companies: { total: number; active: number; trial: number; suspended: number };
  users: number;
  /** Monthly recurring revenue from active companies (PKR). */
  mrr: number;
  /** Unpaid invoices, PKR. */
  outstanding: number;
  overdueInvoices: number;
  /** Last 6 months, oldest first. */
  revenueByMonth: { period: string; collected: number; billed: number }[];
  moduleAdoption: { module: SellableModuleKey; companies: number }[];
  recentCompanies: AdminCompanyDto[];
  pendingRequests: number;
}

// ---------------------------------------------------------------- system

export interface HealthResponseDto {
  status: 'ok' | 'degraded';
  version: string;
  uptimeSeconds: number;
  checks: Record<string, 'up' | 'down'>;
}
