import type { KnownPermission } from '@shared/types/contracts';

/** Permissions used by the Task Board module. Keys are for code; values are the contract strings. */
export const TASKS_PERMISSIONS = {
  read: 'tasks:read',
  write: 'tasks:write',
} as const satisfies Record<string, KnownPermission>;
