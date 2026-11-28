import type { Permission, Role, UserDto } from '@shared/types/contracts';

export const MOCK_PASSWORD = 'Password@123';

export interface MockUser extends UserDto {
  role: Role;
  companyId?: string;
  password: string;
}

export const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  SUPER_ADMIN: [
    'companies:read',
    'companies:write',
    'plans:read',
    'plans:write',
    'modules:manage',
    'billing:read',
    'billing:write',
    'audit:read',
  ],
  SUPPORT: ['companies:read', 'plans:read', 'billing:read', 'audit:read'],
  COMPANY_ADMIN: [
    'company:settings',
    'users:read',
    'users:write',
    'team:read',
    'team:write',
    'hr:read',
    'hr:write',
    'leave:approve',
    'attendance:read',
    'attendance:write',
    'payroll:read',
    'payroll:write',
    'payroll:run',
    'tasks:read',
    'tasks:write',
    'comms:read',
    'comms:write',
    'accounting:read',
    'accounting:write',
  ],
  HR_MANAGER: [
    'users:read',
    'team:read',
    'team:write',
    'hr:read',
    'hr:write',
    'leave:approve',
    'attendance:read',
    'attendance:write',
    'payroll:read',
    'comms:read',
  ],
  ACCOUNTANT: [
    'team:read',
    'payroll:read',
    'payroll:write',
    'payroll:run',
    'accounting:read',
    'accounting:write',
  ],
  TEAM_LEAD: [
    'team:read',
    'attendance:read',
    'tasks:read',
    'tasks:write',
    'comms:read',
    'comms:write',
  ],
  EMPLOYEE: [
    'profile:self',
    'attendance:self',
    'payroll:self',
    'leave:request',
    'tasks:read',
    'comms:read',
  ],
};

export const users: MockUser[] = [
  {
    id: 'usr_super',
    name: 'Sana Platform',
    email: 'superadmin@workhub.test',
    role: 'SUPER_ADMIN',
    password: MOCK_PASSWORD,
  },
  {
    id: 'usr_support',
    name: 'Bilal Support',
    email: 'support@workhub.test',
    role: 'SUPPORT',
    password: MOCK_PASSWORD,
  },
  {
    id: 'usr_acme_admin',
    name: 'Ayesha Khan',
    email: 'admin@acme.test',
    role: 'COMPANY_ADMIN',
    companyId: 'cmp_acme',
    password: MOCK_PASSWORD,
  },
  {
    id: 'usr_acme_hr',
    name: 'Hamza Ali',
    email: 'hr@acme.test',
    role: 'HR_MANAGER',
    companyId: 'cmp_acme',
    password: MOCK_PASSWORD,
  },
  {
    id: 'usr_acme_acc',
    name: 'Fatima Noor',
    email: 'accounts@acme.test',
    role: 'ACCOUNTANT',
    companyId: 'cmp_acme',
    password: MOCK_PASSWORD,
  },
  {
    id: 'usr_acme_lead',
    name: 'Usman Tariq',
    email: 'lead@acme.test',
    role: 'TEAM_LEAD',
    companyId: 'cmp_acme',
    password: MOCK_PASSWORD,
  },
  {
    id: 'usr_acme_emp',
    name: 'Zainab Raza',
    email: 'employee@acme.test',
    role: 'EMPLOYEE',
    companyId: 'cmp_acme',
    password: MOCK_PASSWORD,
  },
  {
    id: 'usr_beta_admin',
    name: 'Omar Siddiqui',
    email: 'admin@beta.test',
    role: 'COMPANY_ADMIN',
    companyId: 'cmp_beta',
    password: MOCK_PASSWORD,
  },
];
