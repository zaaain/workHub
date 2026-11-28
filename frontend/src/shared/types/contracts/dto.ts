/*
 * WorkHub API contracts — KEEP IDENTICAL in both projects:
 *   frontend/src/shared/types/contracts/  <->  backend/src/common/contracts/
 * Change both in the same piece of work and bump CONTRACTS_VERSION (version.ts).
 * Long term the backend publishes an OpenAPI spec and the frontend generates these types from it.
 */

import type { ModuleKey } from './modules.js';
import type { Permission } from './permissions.js';
import type { Role } from './roles.js';

export interface UserDto {
  id: string;
  name: string;
  email: string;
  avatarUrl?: string;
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

// ---------------------------------------------------------------- platform (Super Admin)

export const COMPANY_PLANS = ['starter', 'business', 'enterprise'] as const;
export type CompanyPlan = (typeof COMPANY_PLANS)[number];

export const COMPANY_STATUSES = ['active', 'trial', 'suspended'] as const;
export type CompanyStatus = (typeof COMPANY_STATUSES)[number];

/** Row returned by `GET /admin/companies` (platform roles only). */
export interface AdminCompanyDto {
  id: string;
  name: string;
  slug: string;
  plan: CompanyPlan;
  status: CompanyStatus;
  employees: number;
  enabledModules: ModuleKey[];
  /** ISO date (YYYY-MM-DD). */
  createdAt: string;
}

// ---------------------------------------------------------------- system

export interface HealthResponseDto {
  status: 'ok' | 'degraded';
  version: string;
  uptimeSeconds: number;
  checks: Record<string, 'up' | 'down'>;
}
