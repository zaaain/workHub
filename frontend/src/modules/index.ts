import type { SellableModuleKey } from '@shared/types/contracts';
import type { RouteManifest } from '@shared/types/routes';

import * as accounting from './accounting';
import * as attendance from './attendance';
import * as comms from './comms';
import * as hr from './hr';
import * as payroll from './payroll';
import * as tasks from './tasks';
import * as team from './team';

/**
 * Registry of every sellable module's route manifest (all portals). Add new modules here.
 * `core` is not a module folder: its pages live in the portals (dashboards, settings, profile).
 */
export const moduleRoutes: Record<SellableModuleKey, RouteManifest[]> = {
  team: team.routes,
  hr: hr.routes,
  attendance: attendance.routes,
  payroll: payroll.routes,
  tasks: tasks.routes,
  comms: comms.routes,
  accounting: accounting.routes,
};
