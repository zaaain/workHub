/*
 * WorkHub API contracts — KEEP IDENTICAL in both projects:
 *   frontend/src/types/contracts/  <->  backend/src/common/contracts/
 * Change both in the same piece of work and bump CONTRACTS_VERSION (version.ts).
 * Long term the backend publishes an OpenAPI spec and the frontend generates these types from it.
 */

import type {
  AccountDto,
  AccountingDashboardDto,
  BankDto,
  CreateAccountRequestDto,
  CreateBankRequestDto,
  CreatePartyRequestDto,
  CreateVoucherRequestDto,
  FinancialStatementsDto,
  ImportVouchersRequestDto,
  ImportVouchersResponseDto,
  LedgerDto,
  OutstandingRowDto,
  PartyDto,
  TrialBalanceDto,
  UpdateAccountRequestDto,
  UpdatePartyRequestDto,
  VoucherDto,
} from './accounting.js';
import type {
  CatalogDto,
  CatalogModuleDto,
  CompanyModulesDto,
  CreateCatalogModuleRequestDto,
  CreateModuleRequestDto,
  DecideModuleRequestDto,
  ModuleRequestDto,
  SuitePlanDto,
  UpdateCatalogModuleRequestDto,
  UpdateSuiteRequestDto,
} from './catalog.js';
import type {
  ChannelDto,
  CreateChannelRequestDto,
  MessageDto,
  OpenDirectChannelRequestDto,
  SendMessageRequestDto,
} from './comms.js';
import type {
  AdminCompanyDetailDto,
  AdminCompanyDto,
  AttendanceRecordDto,
  ChangePasswordRequestDto,
  CompanyDashboardDto,
  CompanyUserDto,
  CreateUserRequestDto,
  DirectoryEntryDto,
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
import type {
  CreateLeaveRequestDto,
  DecideLeaveRequestDto,
  DocumentDto,
  EmployeeDto,
  EmployeeReportDto,
  LeaveBalanceDto,
  LeaveRequestDto,
  UpdateEmployeeRequestDto,
} from './hr.js';
import type {
  CreatePayrollRunRequestDto,
  PayrollRunDetailDto,
  PayrollRunDto,
  PayslipDto,
} from './payroll.js';
import type { CompanySettingsDto, UpdateCompanySettingsRequestDto } from './settings.js';
import type {
  CreateCommentRequestDto,
  CreateProjectRequestDto,
  CreateTaskRequestDto,
  MoveTaskRequestDto,
  ProjectDto,
  TaskCommentDto,
  TaskDetailDto,
  TaskDto,
  UpdateProjectRequestDto,
  UpdateTaskRequestDto,
} from './tasks.js';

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
  /** Active colleagues (id, name, role) for pickers: chat, task assignees. Any company user. */
  'GET /directory': { body: undefined; response: DirectoryEntryDto[] };
  /** 409 `EMAIL_TAKEN` (fields.email) if the email is already used. */
  'POST /users': { body: CreateUserRequestDto; response: CompanyUserDto };
  'PATCH /users/:id': { body: UpdateUserRequestDto; response: CompanyUserDto };
  /** 204. Soft delete: the account can no longer sign in; history is kept. 422 for yourself. */
  'DELETE /users/:id': { body: undefined; response: undefined };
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

  // module catalog (platform)
  'GET /admin/catalog': { body: undefined; response: CatalogDto };
  /** 409 `KEY_TAKEN`. */
  'POST /admin/catalog': { body: CreateCatalogModuleRequestDto; response: CatalogModuleDto };
  'PATCH /admin/catalog/:key': { body: UpdateCatalogModuleRequestDto; response: CatalogModuleDto };
  'PUT /admin/catalog/suite': { body: UpdateSuiteRequestDto; response: SuitePlanDto };
  /** Query: `?status=pending|approved|rejected|cancelled` (optional). Newest first. */
  'GET /admin/module-requests': { body: undefined; response: ModuleRequestDto[] };
  /** 409 `NOT_PENDING`. Approving applies the plan and modules and updates this month's bill. */
  'POST /admin/module-requests/:id/decide': {
    body: DecideModuleRequestDto;
    response: ModuleRequestDto;
  };

  // company: modules marketplace (COMPANY_ADMIN)
  'GET /company/modules': { body: undefined; response: CompanyModulesDto };
  /** 409 `REQUEST_PENDING` if one is already waiting; 422 `MODULE_DEPENDENCY` / `MODULE_UNAVAILABLE`. */
  'POST /company/module-requests': { body: CreateModuleRequestDto; response: ModuleRequestDto };
  'POST /company/module-requests/:id/cancel': { body: undefined; response: ModuleRequestDto };

  // company settings: any company user reads (letterhead for PDFs); `company:settings` changes
  'GET /company/settings': { body: undefined; response: CompanySettingsDto };
  'PATCH /company/settings': {
    body: UpdateCompanySettingsRequestDto;
    response: CompanySettingsDto;
  };
  /** multipart/form-data `file` (png/jpeg/webp, ≤ 512 KB). 422 `FILE_INVALID`. */
  'POST /company/logo': { body: FormData; response: CompanySettingsDto };

  // HR: employee records
  'GET /hr/employees': { body: undefined; response: EmployeeDto[] };
  'GET /hr/employees/:id': { body: undefined; response: EmployeeDto };
  'PATCH /hr/employees/:id': { body: UpdateEmployeeRequestDto; response: EmployeeDto };
  /** Query: `?from=YYYY-MM-DD&to=YYYY-MM-DD` (default: this month). */
  'GET /hr/employees/:id/report': { body: undefined; response: EmployeeReportDto };
  'GET /hr/employees/:id/documents': { body: undefined; response: DocumentDto[] };
  /** multipart/form-data `file` + `category`. 422 `FILE_INVALID` (type or size). */
  'POST /hr/employees/:id/documents': { body: FormData; response: DocumentDto };
  'GET /hr/me': { body: undefined; response: EmployeeDto };
  /** Query as for the employee report. */
  'GET /reports/me': { body: undefined; response: EmployeeReportDto };

  // documents (own, or any in the company with `documents:read`)
  'GET /documents/me': { body: undefined; response: DocumentDto[] };
  'POST /documents/me': { body: FormData; response: DocumentDto };
  /** The file itself (Content-Disposition: attachment). */
  'GET /documents/:id/file': { body: undefined; response: Blob };
  /** 204. */
  'DELETE /documents/:id': { body: undefined; response: undefined };

  // leave
  /** Query: `?status=pending|…` (optional). */
  'GET /leave': { body: undefined; response: LeaveRequestDto[] };
  /** 409 `NOT_PENDING`. Approving marks the days as leave in attendance. */
  'POST /leave/:id/decide': { body: DecideLeaveRequestDto; response: LeaveRequestDto };
  'GET /leave/me': { body: undefined; response: LeaveRequestDto[] };
  /** 422 `INSUFFICIENT_BALANCE` / `OVERLAPPING_LEAVE` / `NO_WORKING_DAYS`. */
  'POST /leave/me': { body: CreateLeaveRequestDto; response: LeaveRequestDto };
  'POST /leave/me/:id/cancel': { body: undefined; response: LeaveRequestDto };
  'GET /leave/me/balance': { body: undefined; response: LeaveBalanceDto[] };

  // payroll
  'GET /payroll/runs': { body: undefined; response: PayrollRunDto[] };
  /** 409 `RUN_EXISTS`; 422 for a future period. Calculated from attendance and leave. */
  'POST /payroll/runs': { body: CreatePayrollRunRequestDto; response: PayrollRunDetailDto };
  'GET /payroll/runs/:id': { body: undefined; response: PayrollRunDetailDto };
  /** Recalculate a draft from current data. 409 `NOT_DRAFT`. */
  'POST /payroll/runs/:id/recalculate': { body: undefined; response: PayrollRunDetailDto };
  /** 409 `NOT_DRAFT`. */
  'POST /payroll/runs/:id/finalize': { body: undefined; response: PayrollRunDetailDto };
  /** 409 `NOT_FINALIZED`. Posts a salary voucher when Accounting is active. */
  'POST /payroll/runs/:id/pay': { body: undefined; response: PayrollRunDetailDto };
  /** 204. Drafts only (409 `NOT_DRAFT`). */
  'DELETE /payroll/runs/:id': { body: undefined; response: undefined };
  /** Finalized and paid payslips only. */
  'GET /payslips/me': { body: undefined; response: PayslipDto[] };
  /** Your own, or any in the company with `payroll:read`. */
  'GET /payslips/:id': { body: undefined; response: PayslipDto };

  // tasks
  'GET /projects': { body: undefined; response: ProjectDto[] };
  /** 409 `KEY_TAKEN`. */
  'POST /projects': { body: CreateProjectRequestDto; response: ProjectDto };
  'PATCH /projects/:id': { body: UpdateProjectRequestDto; response: ProjectDto };
  /** Query: `?projectId=` and/or `?assignee=me`. Without `tasks:write` only your projects' tasks. */
  'GET /tasks': { body: undefined; response: TaskDto[] };
  'POST /tasks': { body: CreateTaskRequestDto; response: TaskDto };
  'GET /tasks/:id': { body: undefined; response: TaskDetailDto };
  /** Without `tasks:write`: only the assignee, and only `status`. */
  'PATCH /tasks/:id': { body: UpdateTaskRequestDto; response: TaskDto };
  /** Same rule as PATCH. Returns the moved task (other orders shift on the server). */
  'POST /tasks/:id/move': { body: MoveTaskRequestDto; response: TaskDto };
  /** 204. */
  'DELETE /tasks/:id': { body: undefined; response: undefined };
  'POST /tasks/:id/comments': { body: CreateCommentRequestDto; response: TaskCommentDto };

  // communication hub
  'GET /channels': { body: undefined; response: ChannelDto[] };
  'POST /channels': { body: CreateChannelRequestDto; response: ChannelDto };
  'POST /channels/direct': { body: OpenDirectChannelRequestDto; response: ChannelDto };
  /** Query: `?after=<ISO date-time>` for new messages only. Oldest first. */
  'GET /channels/:id/messages': { body: undefined; response: MessageDto[] };
  /** 403 `READ_ONLY` for announcements without `comms:write`. */
  'POST /channels/:id/messages': { body: SendMessageRequestDto; response: MessageDto };
  'POST /channels/:id/read': { body: undefined; response: OkResponseDto };

  // accounting
  'GET /accounting/dashboard': { body: undefined; response: AccountingDashboardDto };
  'GET /accounting/accounts': { body: undefined; response: AccountDto[] };
  'POST /accounting/accounts': { body: CreateAccountRequestDto; response: AccountDto };
  'PATCH /accounting/accounts/:id': { body: UpdateAccountRequestDto; response: AccountDto };
  /** 204. 409 `ACCOUNT_IN_USE` (has entries or children, or is a system account). */
  'DELETE /accounting/accounts/:id': { body: undefined; response: undefined };
  /** Query: `?kind=customer|supplier`. */
  'GET /accounting/parties': { body: undefined; response: PartyDto[] };
  'POST /accounting/parties': { body: CreatePartyRequestDto; response: PartyDto };
  'PATCH /accounting/parties/:id': { body: UpdatePartyRequestDto; response: PartyDto };
  'GET /accounting/banks': { body: undefined; response: BankDto[] };
  'POST /accounting/banks': { body: CreateBankRequestDto; response: BankDto };
  /** Query: `?from&to&type&q`. Newest first. */
  'GET /accounting/vouchers': { body: undefined; response: VoucherDto[] };
  /** 422 `UNBALANCED` if debits ≠ credits; `GROUP_ACCOUNT` if posting to a group. */
  'POST /accounting/vouchers': { body: CreateVoucherRequestDto; response: VoucherDto };
  'GET /accounting/vouchers/:id': { body: undefined; response: VoucherDto };
  /** Posts the mirror voucher. 409 `ALREADY_REVERSED`. */
  'POST /accounting/vouchers/:id/reverse': { body: undefined; response: VoucherDto };
  'POST /accounting/vouchers/import': {
    body: ImportVouchersRequestDto;
    response: ImportVouchersResponseDto;
  };
  /** Query: `?accountId&from&to`. */
  'GET /accounting/ledger': { body: undefined; response: LedgerDto };
  /** Query: `?asOf=YYYY-MM-DD`. */
  'GET /accounting/trial-balance': { body: undefined; response: TrialBalanceDto };
  /** Query: `?from&to`. Income statement for the range, balance sheet as of `to`. */
  'GET /accounting/statements': { body: undefined; response: FinancialStatementsDto };
  /** Query: `?kind=customer|supplier`. Parties with a non-zero balance. */
  'GET /accounting/outstanding': { body: undefined; response: OutstandingRowDto[] };
}

export type ApiRoute = keyof ApiContract;
export type ApiResponse<R extends ApiRoute> = ApiContract[R]['response'];
export type ApiBody<R extends ApiRoute> = ApiContract[R]['body'];

/** Request headers every authenticated call sends. */
export const API_HEADERS = {
  authorization: 'Authorization',
  tenantId: 'X-Tenant-Id',
} as const;
