/*
 * WorkHub API contracts — KEEP IDENTICAL in both projects:
 *   frontend/src/types/contracts/  <->  backend/src/common/contracts/
 * Change both in the same piece of work and bump CONTRACTS_VERSION (version.ts).
 * Long term the backend publishes an OpenAPI spec and the frontend generates these types from it.
 */

import type {
  AdminCompanyDetailDto,
  AdminCompanyDto,
  AttendanceRecordDto,
  ChangePasswordRequestDto,
  CompanyDashboardDto,
  CompanyUserDto,
  CreateUserRequestDto,
  EmployeeDashboardDto,
  ForgotPasswordRequestDto,
  HealthResponseDto,
  InvoiceDto,
  LoginRequestDto,
  LoginResponseDto,
  MeResponseDto,
  OkResponseDto,
  PlatformDashboardDto,
  RefreshResponseDto,
  RegisterCompanyRequestDto,
  ResetPasswordRequestDto,
  UpdateCompanyRequestDto,
  UpdateProfileRequestDto,
  UpdateUserRequestDto,
  UserDto,
} from './dto.js';

/**
 * HTTP contract: method + path -> request/response DTO. Paths are relative to API_PREFIX (/api/v1).
 * Errors always use ApiErrorDto. Auth: `Authorization: Bearer <accessToken>` (15 min JWT);
 * the refresh token is a 7-day httpOnly, secure cookie set by /auth/login and /auth/refresh.
 */
export interface ApiContract {
  'GET /health': { body: undefined; response: HealthResponseDto };
  'POST /auth/login': { body: LoginRequestDto; response: LoginResponseDto };
  'POST /auth/refresh': { body: undefined; response: RefreshResponseDto };
  'GET /auth/me': { body: undefined; response: MeResponseDto };
  /** 204 No Content */
  'POST /auth/logout': { body: undefined; response: undefined };
  'POST /auth/forgot-password': { body: ForgotPasswordRequestDto; response: OkResponseDto };
  'POST /auth/reset-password': { body: ResetPasswordRequestDto; response: OkResponseDto };

  // profile (any signed-in user)
  'PATCH /profile': { body: UpdateProfileRequestDto; response: UserDto };
  /** 422 `WRONG_PASSWORD` (fields.currentPassword) if the current password is wrong. */
  'POST /profile/change-password': { body: ChangePasswordRequestDto; response: OkResponseDto };

  // company portal (scoped to the caller's company; needs the module + permission)
  'GET /dashboard/company': { body: undefined; response: CompanyDashboardDto };
  'GET /users': { body: undefined; response: CompanyUserDto[] };
  /** 409 `EMAIL_TAKEN` (fields.email) if the email is already used. */
  'POST /users': { body: CreateUserRequestDto; response: CompanyUserDto };
  'PATCH /users/:id': { body: UpdateUserRequestDto; response: CompanyUserDto };
  /** Query: `?date=YYYY-MM-DD` (default today). Every user of the company for that day. */
  'GET /attendance': { body: undefined; response: AttendanceRecordDto[] };

  // employee portal (the caller's own data)
  'GET /dashboard/me': { body: undefined; response: EmployeeDashboardDto };
  /** Query: `?month=YYYY-MM` (default this month). */
  'GET /attendance/me': { body: undefined; response: AttendanceRecordDto[] };
  /** 409 `ALREADY_CHECKED_IN`. */
  'POST /attendance/check-in': { body: undefined; response: AttendanceRecordDto };
  /** 409 `NOT_CHECKED_IN` / `ALREADY_CHECKED_OUT`. */
  'POST /attendance/check-out': { body: undefined; response: AttendanceRecordDto };

  // platform (SUPER_ADMIN / SUPPORT)
  'GET /admin/dashboard': { body: undefined; response: PlatformDashboardDto };
  'GET /admin/companies': { body: undefined; response: AdminCompanyDto[] };
  /** 409 `SLUG_TAKEN` / `EMAIL_TAKEN`; 422 `MODULE_DEPENDENCY` if a module's dependencies are missing. */
  'POST /admin/companies': { body: RegisterCompanyRequestDto; response: AdminCompanyDetailDto };
  'GET /admin/companies/:id': { body: undefined; response: AdminCompanyDetailDto };
  /** 422 `MODULE_DEPENDENCY` if a module's dependencies are missing. */
  'PATCH /admin/companies/:id': { body: UpdateCompanyRequestDto; response: AdminCompanyDetailDto };
  /** Query: `?status=paid|due|overdue` (optional). Newest first. */
  'GET /admin/invoices': { body: undefined; response: InvoiceDto[] };
  'POST /admin/invoices/:id/pay': { body: undefined; response: InvoiceDto };
}

export type ApiRoute = keyof ApiContract;
export type ApiResponse<R extends ApiRoute> = ApiContract[R]['response'];
export type ApiBody<R extends ApiRoute> = ApiContract[R]['body'];

/** Request headers every authenticated call sends. */
export const API_HEADERS = {
  authorization: 'Authorization',
  tenantId: 'X-Tenant-Id',
} as const;
