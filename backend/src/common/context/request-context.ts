import { AsyncLocalStorage } from 'node:async_hooks';

import type { Role } from '../contracts/index.js';

/**
 * Per-request context, available anywhere (services, Prisma extensions, loggers) without passing
 * it around. Filled by the request-context middleware, AuthGuard and TenantGuard.
 */
export interface RequestContextStore {
  requestId: string;
  /** Company the request acts on. null = platform scope (super admin) or not resolved yet. */
  tenantId: string | null;
  userId: string | null;
  role: Role | null;
  ip?: string | undefined;
  userAgent?: string | undefined;
}

const storage = new AsyncLocalStorage<RequestContextStore>();

export const RequestContext = {
  run<T>(store: RequestContextStore, fn: () => T): T {
    return storage.run(store, fn);
  },
  get(): RequestContextStore | undefined {
    return storage.getStore();
  },
  /** Mutates the current store (no-op outside a request). */
  set(patch: Partial<RequestContextStore>): void {
    const store = storage.getStore();
    if (store) Object.assign(store, patch);
  },
};
