import { CalendarCheck, LayoutDashboard, SquareKanban, UserRound, Wallet } from 'lucide-react';

import type { RouteManifest } from '@shared/types/routes';

const placeholder = () => import('@shared/components/feedback/PlaceholderPage');

export const employeeRoutes: RouteManifest[] = [
  {
    path: '',
    portal: 'me',
    lazy: () => import('./pages/DashboardPage'),
    nav: { label: 'nav.dashboard', icon: LayoutDashboard, order: 0, primary: true },
  },
  {
    path: 'attendance',
    portal: 'me',
    module: 'attendance',
    permission: 'attendance:self',
    lazy: placeholder,
    nav: { label: 'nav.attendance', icon: CalendarCheck, order: 10, primary: true },
  },
  {
    path: 'tasks',
    portal: 'me',
    module: 'tasks',
    permission: 'tasks:read',
    lazy: placeholder,
    nav: { label: 'nav.tasks', icon: SquareKanban, order: 20, primary: true },
  },
  {
    path: 'payroll',
    portal: 'me',
    module: 'payroll',
    permission: 'payroll:self',
    lazy: placeholder,
    nav: { label: 'nav.payroll', icon: Wallet, order: 30 },
  },
  {
    path: 'profile',
    portal: 'me',
    permission: 'profile:self',
    lazy: placeholder,
    nav: { label: 'nav.profile', icon: UserRound, order: 40, primary: true },
  },
];
