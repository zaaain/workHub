/*
 * WorkHub API contracts — KEEP IDENTICAL in both projects:
 *   frontend/src/shared/types/contracts/  <->  backend/src/common/contracts/
 * Change both in the same piece of work and bump CONTRACTS_VERSION (version.ts).
 * Long term the backend publishes an OpenAPI spec and the frontend generates these types from it.
 */

export * from './api.js';
export * from './dto.js';
export * from './modules.js';
export * from './permissions.js';
export * from './roles.js';
export * from './version.js';
