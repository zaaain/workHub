import type { KnownPermission } from '@shared/types/contracts';

/** Permissions used by the Accounting module. Keys are for code; values are the contract strings. */
export const ACCOUNTING_PERMISSIONS = {
  read: 'accounting:read',
  write: 'accounting:write',
} as const satisfies Record<string, KnownPermission>;
