import {
  Briefcase,
  Calculator,
  CalendarCheck,
  LayoutDashboard,
  MessagesSquare,
  Settings,
  SquareKanban,
  Users,
  Wallet,
  type LucideIcon,
} from 'lucide-react';

import type { ModuleKey } from '@workhub/shared-types';

import type { RouteManifest } from '@shared/types/routes';

const MODULE_NAV: { module: ModuleKey; icon: LucideIcon; primary?: boolean }[] = [
  { module: 'team', icon: Users, primary: true },
  { module: 'hr', icon: Briefcase },
  { module: 'attendance', icon: CalendarCheck, primary: true },
  { module: 'payroll', icon: Wallet },
  { module: 'tasks', icon: SquareKanban, primary: true },
  { module: 'comms', icon: MessagesSquare },
  { module: 'accounting', icon: Calculator },
];

/**
 * Module landing pages (placeholders until each module ships its own manifest in modules/<key>/routes.ts).
 */
const moduleLandings: RouteManifest[] = MODULE_NAV.map(({ module, icon, primary }, i) => ({
  path: module,
  portal: 'app',
  module,
  permission: `${module}:read`,
  lazy: () => import('@shared/components/feedback/PlaceholderPage'),
  nav: { label: `nav.${module}`, icon, order: 10 + i * 10, primary: primary ?? false },
}));

export const companyRoutes: RouteManifest[] = [
  {
    path: '',
    portal: 'app',
    lazy: () => import('./pages/DashboardPage'),
    nav: { label: 'nav.dashboard', icon: LayoutDashboard, order: 0, primary: true },
  },
  ...moduleLandings,
  {
    path: 'settings',
    portal: 'app',
    roles: ['COMPANY_ADMIN'],
    permission: 'company:settings',
    lazy: () => import('@shared/components/feedback/PlaceholderPage'),
    nav: { label: 'nav.settings', icon: Settings, order: 1000 },
  },
];
