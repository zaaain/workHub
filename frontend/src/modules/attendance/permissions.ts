import type { KnownPermission } from '@shared/types/contracts';

/** Permissions used by the Attendance module. Keys are for code; values are the contract strings. */
export const ATTENDANCE_PERMISSIONS = {
  read: 'attendance:read',
  write: 'attendance:write',
  self: 'attendance:self',
} as const satisfies Record<string, KnownPermission>;
