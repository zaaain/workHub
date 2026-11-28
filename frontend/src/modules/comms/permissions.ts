import type { KnownPermission } from '@shared/types/contracts';

/** Permissions used by the Communication Hub module. Keys are for code; values are the contract strings. */
export const COMMS_PERMISSIONS = {
  read: 'comms:read',
  write: 'comms:write',
} as const satisfies Record<string, KnownPermission>;
