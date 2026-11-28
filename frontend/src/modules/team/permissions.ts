import type { KnownPermission } from '@shared/types/contracts';

/** Permissions used by the Team Members module. Keys are for code; values are the contract strings. */
export const TEAM_PERMISSIONS = {
  read: 'team:read',
  write: 'team:write',
} as const satisfies Record<string, KnownPermission>;
