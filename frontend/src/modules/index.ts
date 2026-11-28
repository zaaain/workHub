import type { ModuleKey } from '@workhub/shared-types';

import type { RouteManifest } from '@shared/types/routes';

import * as accounting from './accounting';
import * as attendance from './attendance';
import * as comms from './comms';
import * as hr from './hr';
import * as payroll from './payroll';
import * as tasks from './tasks';
import * as team from './team';

/** Registry of every business module's route manifest. Add new modules here. */
export const moduleRoutes: Record<ModuleKey, RouteManifest[]> = {
  team: team.routes,
  hr: hr.routes,
  attendance: attendance.routes,
  payroll: payroll.routes,
  tasks: tasks.routes,
  comms: comms.routes,
  accounting: accounting.routes,
};
