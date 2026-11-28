import { LayoutDashboard, UserRound } from 'lucide-react';

import type { RouteManifest } from '@shared/types/routes';

/** Employee portal pages owned by `core`. Module pages come from each module's routes.ts. */
export const employeeRoutes: RouteManifest[] = [
  {
    path: '',
    portal: 'me',
    lazy: () => import('./pages/DashboardPage'),
    nav: { label: 'nav.dashboard', icon: LayoutDashboard, order: 0, primary: true },
  },
  {
    path: 'profile',
    portal: 'me',
    permission: 'profile:self',
    lazy: () => import('@shared/components/feedback/PlaceholderPage'),
    nav: { label: 'nav.profile', icon: UserRound, order: 40, primary: true },
  },
];
