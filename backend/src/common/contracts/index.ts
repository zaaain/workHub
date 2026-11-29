/*
 * WorkHub API contracts — KEEP IDENTICAL in both projects:
 *   frontend/src/types/contracts/  <->  backend/src/common/contracts/
 * Change both in the same piece of work and bump CONTRACTS_VERSION (version.ts).
 * Long term the backend publishes an OpenAPI spec and the frontend generates these types from it.
 */

export * from './accounting.js';
export * from './api.js';
export * from './catalog.js';
export * from './comms.js';
export * from './dto.js';
export * from './hr.js';
export * from './modules.js';
export * from './payroll.js';
export * from './permissions.js';
export * from './roles.js';
export * from './settings.js';
export * from './tasks.js';
export * from './version.js';
