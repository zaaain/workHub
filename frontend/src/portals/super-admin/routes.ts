import { Building2, CreditCard, LayoutDashboard } from 'lucide-react';

import type { RouteManifest } from '@shared/types/routes';

export const superAdminRoutes: RouteManifest[] = [
  {
    path: '',
    portal: 'admin',
    lazy: () => import('./pages/DashboardPage'),
    nav: { label: 'nav.dashboard', icon: LayoutDashboard, order: 0, primary: true },
  },
  {
    path: 'companies',
    portal: 'admin',
    permission: 'companies:read',
    lazy: () => import('./pages/CompaniesPage'),
    nav: { label: 'nav.companies', icon: Building2, order: 10, primary: true },
  },
  {
    path: 'plans',
    portal: 'admin',
    roles: ['SUPER_ADMIN'],
    permission: 'plans:read',
    lazy: () => import('@shared/components/feedback/PlaceholderPage'),
    nav: { label: 'nav.plans', icon: CreditCard, order: 20, primary: true },
  },
];
