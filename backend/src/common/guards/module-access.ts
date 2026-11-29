import type { ModuleKey } from '../contracts/index.js';

/** Reads which modules a company has switched on. Implemented in database/ (Prisma). */
export interface ModuleAccessReader {
  getEnabledModules(tenantId: string): Promise<ModuleKey[]>;
}

export const MODULE_ACCESS_READER = Symbol('MODULE_ACCESS_READER');
