import { moduleRoutes } from '@modules/index';
import { companyRoutes } from '@portals/company/routes';
import { employeeRoutes } from '@portals/employee/routes';
import { superAdminRoutes } from '@portals/super-admin/routes';
import type { Portal } from '@shared/types/contracts';
import type { RouteManifest } from '@shared/types/routes';

export type LazyLayout = () => Promise<{ default: React.ComponentType }>;

export interface PortalDefinition {
  portal: Portal;
  basePath: `/${Portal}`;
  layout: LazyLayout;
}

export const PORTAL_DEFINITIONS: readonly PortalDefinition[] = [
  {
    portal: 'admin',
    basePath: '/admin',
    layout: () => import('@portals/super-admin/layout/SuperAdminLayout'),
  },
  {
    portal: 'app',
    basePath: '/app',
    layout: () => import('@portals/company/layout/CompanyLayout'),
  },
  {
    portal: 'me',
    basePath: '/me',
    layout: () => import('@portals/employee/layout/EmployeeLayout'),
  },
];

/** Every route manifest in the app: portal routes + every module's routes. */
export const ALL_MANIFESTS: readonly RouteManifest[] = [
  ...superAdminRoutes,
  ...companyRoutes,
  ...employeeRoutes,
  ...Object.values(moduleRoutes).flat(),
];
