/*
 * WorkHub API contracts — KEEP IDENTICAL in both projects:
 *   frontend/src/shared/types/contracts/  <->  backend/src/common/contracts/
 * Change both in the same piece of work and bump CONTRACTS_VERSION (version.ts).
 * Long term the backend publishes an OpenAPI spec and the frontend generates these types from it.
 */

export const ROLES = [
  'SUPER_ADMIN',
  'SUPPORT',
  'COMPANY_ADMIN',
  'HR_MANAGER',
  'ACCOUNTANT',
  'TEAM_LEAD',
  'EMPLOYEE',
] as const;

export type Role = (typeof ROLES)[number];

export type Portal = 'admin' | 'app' | 'me';

export const PLATFORM_ROLES = ['SUPER_ADMIN', 'SUPPORT'] as const satisfies readonly Role[];
export const COMPANY_ROLES = [
  'COMPANY_ADMIN',
  'HR_MANAGER',
  'ACCOUNTANT',
  'TEAM_LEAD',
] as const satisfies readonly Role[];
export const EMPLOYEE_ROLES = ['EMPLOYEE'] as const satisfies readonly Role[];

export const PORTAL_ROLES: Record<Portal, readonly Role[]> = {
  admin: PLATFORM_ROLES,
  app: COMPANY_ROLES,
  me: EMPLOYEE_ROLES,
};

export function portalForRole(role: Role): Portal {
  if ((PLATFORM_ROLES as readonly Role[]).includes(role)) return 'admin';
  if ((EMPLOYEE_ROLES as readonly Role[]).includes(role)) return 'me';
  return 'app';
}

export function isRole(value: unknown): value is Role {
  return typeof value === 'string' && (ROLES as readonly string[]).includes(value);
}
