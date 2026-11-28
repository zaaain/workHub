import { AccountingModule } from './accounting/accounting.module.js';
import { AttendanceModule } from './attendance/attendance.module.js';
import { AuthModule } from './auth/auth.module.js';
import { BillingModule } from './billing/billing.module.js';
import { CommsModule } from './comms/comms.module.js';
import { HealthModule } from './health/health.module.js';
import { HrModule } from './hr/hr.module.js';
import { PayrollModule } from './payroll/payroll.module.js';
import { SuperAdminModule } from './super-admin/super-admin.module.js';
import { TasksModule } from './tasks/tasks.module.js';
import { TeamModule } from './team/team.module.js';
import { TenantsModule } from './tenants/tenants.module.js';
import { UsersModule } from './users/users.module.js';

/** Platform/core feature modules. */
export const CORE_MODULES = [
  HealthModule,
  AuthModule,
  TenantsModule,
  UsersModule,
  SuperAdminModule,
  BillingModule,
];

/** Sellable business modules (switched on per company). */
export const BUSINESS_MODULES = [
  TeamModule,
  HrModule,
  AttendanceModule,
  PayrollModule,
  TasksModule,
  CommsModule,
  AccountingModule,
];
