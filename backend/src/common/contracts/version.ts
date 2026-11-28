/*
 * WorkHub API contracts — KEEP IDENTICAL in both projects:
 *   frontend/src/shared/types/contracts/  <->  backend/src/common/contracts/
 * Change both in the same piece of work and bump CONTRACTS_VERSION (version.ts).
 * Long term the backend publishes an OpenAPI spec and the frontend generates these types from it.
 */

/** Bump on every contract change (semver: breaking = major). */
export const CONTRACTS_VERSION = '1.1.0';

/** All REST endpoints live under this prefix. */
export const API_PREFIX = '/api/v1';
