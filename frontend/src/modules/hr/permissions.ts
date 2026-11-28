import type { KnownPermission } from '@shared/types/contracts';

/** Permissions used by the HR module. Keys are for code; values are the contract strings. */
export const HR_PERMISSIONS = {
  read: 'hr:read',
  write: 'hr:write',
  requestLeave: 'leave:request',
  approveLeave: 'leave:approve',
} as const satisfies Record<string, KnownPermission>;
