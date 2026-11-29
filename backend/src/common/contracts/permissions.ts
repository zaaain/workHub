/*
 * WorkHub API contracts — KEEP IDENTICAL in both projects:
 *   frontend/src/types/contracts/  <->  backend/src/common/contracts/
 * Change both in the same piece of work and bump CONTRACTS_VERSION (version.ts).
 * Long term the backend publishes an OpenAPI spec and the frontend generates these types from it.
 */

/**
 * Permission strings follow `<resource>:<action>`, e.g. `payroll:run`.
 * The backend is the source of truth; this list documents the known ones so the
 * frontend gets autocomplete. Unknown strings from the API are still accepted.
 */
export const PERMISSIONS = [
  // platform
  'companies:read',
  'companies:write',
  'plans:read',
  'plans:write',
  'modules:manage',
  'billing:read',
  'billing:write',
  'audit:read',
  // company
  'company:settings',
  'users:read',
  'users:write',
  'team:read',
  'team:write',
  'hr:read',
  'hr:write',
  'leave:request',
  'leave:approve',
  'attendance:read',
  'attendance:write',
  'attendance:self',
  'payroll:read',
  'payroll:write',
  'payroll:run',
  'payroll:self',
  'tasks:read',
  'tasks:write',
  'comms:read',
  'comms:write',
  'accounting:read',
  'accounting:write',
  'documents:read',
  'documents:write',
  // employee
  'profile:self',
] as const;

export type KnownPermission = (typeof PERMISSIONS)[number];
// Accept arbitrary strings but keep autocomplete for known ones.
export type Permission = KnownPermission | (string & {});
