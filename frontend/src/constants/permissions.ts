import type { KnownPermission } from '@/types/contracts';

/**
 * Permission strings grouped by module, for use in routes, `<Can>` and `useHasPermission`.
 * Keys are for code; values are the contract strings (`resource:action`) the backend checks.
 * New permission strings must first be added to `types/contracts/permissions.ts` (and the backend).
 */
export const PERMISSIONS = {
  core: {
    profile: 'profile:self',
    companySettings: 'company:settings',
  },
  platform: {
    readCompanies: 'companies:read',
    writeCompanies: 'companies:write',
    manageModules: 'modules:manage',
    readBilling: 'billing:read',
    writeBilling: 'billing:write',
  },
  team: {
    users: 'users:read',
    writeUsers: 'users:write',
    read: 'team:read',
    write: 'team:write',
  },
  hr: {
    read: 'hr:read',
    write: 'hr:write',
    requestLeave: 'leave:request',
    approveLeave: 'leave:approve',
    readDocuments: 'documents:read',
    writeDocuments: 'documents:write',
  },
  attendance: {
    read: 'attendance:read',
    write: 'attendance:write',
    self: 'attendance:self',
  },
  payroll: {
    read: 'payroll:read',
    write: 'payroll:write',
    run: 'payroll:run',
    self: 'payroll:self',
  },
  tasks: {
    read: 'tasks:read',
    write: 'tasks:write',
  },
  comms: {
    read: 'comms:read',
    write: 'comms:write',
  },
  accounting: {
    read: 'accounting:read',
    write: 'accounting:write',
  },
} as const satisfies Record<string, Record<string, KnownPermission>>;
