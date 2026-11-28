/*
 * WorkHub API contracts — KEEP IDENTICAL in both projects:
 *   frontend/src/shared/types/contracts/  <->  backend/src/common/contracts/
 * Change both in the same piece of work and bump CONTRACTS_VERSION (version.ts).
 * Long term the backend publishes an OpenAPI spec and the frontend generates these types from it.
 */

import type {
  AdminCompanyDto,
  HealthResponseDto,
  ForgotPasswordRequestDto,
  LoginRequestDto,
  LoginResponseDto,
  MeResponseDto,
  OkResponseDto,
  RefreshResponseDto,
  ResetPasswordRequestDto,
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
  'GET /admin/companies': { body: undefined; response: AdminCompanyDto[] };
}

export type ApiRoute = keyof ApiContract;
export type ApiResponse<R extends ApiRoute> = ApiContract[R]['response'];
export type ApiBody<R extends ApiRoute> = ApiContract[R]['body'];

/** Request headers every authenticated call sends. */
export const API_HEADERS = {
  authorization: 'Authorization',
  tenantId: 'X-Tenant-Id',
} as const;
