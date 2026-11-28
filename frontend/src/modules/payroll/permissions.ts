import type { KnownPermission } from '@shared/types/contracts';

/** Permissions used by the Payroll module. Keys are for code; values are the contract strings. */
export const PAYROLL_PERMISSIONS = {
  read: 'payroll:read',
  write: 'payroll:write',
  run: 'payroll:run',
  self: 'payroll:self',
} as const satisfies Record<string, KnownPermission>;
