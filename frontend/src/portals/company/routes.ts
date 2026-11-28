import { LayoutDashboard, Settings } from 'lucide-react';

import type { RouteManifest } from '@shared/types/routes';

/** Company portal pages owned by `core`. Module pages come from each module's routes.ts. */
export const companyRoutes: RouteManifest[] = [
  {
    path: '',
    portal: 'app',
    lazy: () => import('./pages/DashboardPage'),
    nav: { label: 'nav.dashboard', icon: LayoutDashboard, order: 0, primary: true },
  },
  {
    path: 'settings',
    portal: 'app',
    roles: ['COMPANY_ADMIN'],
    permission: 'company:settings',
    lazy: () => import('@shared/components/feedback/PlaceholderPage'),
    nav: { label: 'nav.settings', icon: Settings, order: 1000 },
  },
];
