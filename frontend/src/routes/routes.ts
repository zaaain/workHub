/**
 * ALL ROUTES OF THE APP, IN ONE FILE.
 *
 * - The sidebar, mobile bottom nav and drawer are built from these lists (`nav`), so a page appears
 *   in the menu only if it is listed here — and only for users who are allowed to open it.
 * - `buildRoutes` turns them into the router: a route the user may not open (wrong role, missing
 *   permission, module switched off) never loads its page; its URL shows 403 / Upgrade instead.
 *
 * Adding a page: create it in `pages/<portal>/…`, then add one entry to the right list below.
 */
import {
  Briefcase,
  Building2,
  Calculator,
  CalendarCheck,
  CalendarDays,
  Receipt,
  LayoutDashboard,
  MessagesSquare,
  Settings,
  SquareKanban,
  UserRound,
  Users,
  Wallet,
} from 'lucide-react';

import { PERMISSIONS as P } from '@/constants/permissions';
import type { LazyPage, PortalDefinition, RouteManifest } from '@/types/routes';

// Module pages are placeholders until each module is built (see the roadmap in CLAUDE.md).
const placeholder: LazyPage = () => import('@/components/common/PlaceholderPage');
// "My profile" is the same page in every portal.
const profile: LazyPage = () => import('@/pages/common/ProfilePage');

/* -------------------------------------------------------------------------------------------- */
/* Public pages (no login needed). Signed-in users are redirected away from the auth pages.      */
/* -------------------------------------------------------------------------------------------- */

export const AUTH_ROUTES: readonly { path: string; lazy: LazyPage }[] = [
  { path: '/login', lazy: () => import('@/pages/auth/LoginPage') },
  { path: '/forgot-password', lazy: () => import('@/pages/auth/ForgotPasswordPage') },
  { path: '/reset-password', lazy: () => import('@/pages/auth/ResetPasswordPage') },
];

/** `/dev/ui` exists only when VITE_APP_ENV=local (statically replaced, so it is tree-shaken elsewhere). */
export const DEV_ROUTES: readonly { path: string; lazy: LazyPage }[] =
  import.meta.env.VITE_APP_ENV === 'local'
    ? [{ path: '/dev/ui', lazy: () => import('@/pages/dev/UiShowcasePage') }]
    : [];

/* -------------------------------------------------------------------------------------------- */
/* Portals: base path + layout (sidebar/topbar shell) for each of the three portals.             */
/* -------------------------------------------------------------------------------------------- */

export const PORTALS: readonly PortalDefinition[] = [
  {
    portal: 'admin',
    basePath: '/admin',
    layout: () => import('@/components/layout/SuperAdminLayout'),
  },
  { portal: 'app', basePath: '/app', layout: () => import('@/components/layout/CompanyLayout') },
  { portal: 'me', basePath: '/me', layout: () => import('@/components/layout/EmployeeLayout') },
];

/* -------------------------------------------------------------------------------------------- */
/* /admin — Super Admin portal (SUPER_ADMIN, SUPPORT)                                            */
/* -------------------------------------------------------------------------------------------- */

export const ADMIN_ROUTES: RouteManifest[] = [
  {
    path: '',
    portal: 'admin',
    lazy: () => import('@/pages/admin/DashboardPage'),
    nav: { label: 'nav.dashboard', icon: LayoutDashboard, order: 0, primary: true },
  },
  {
    path: 'companies',
    portal: 'admin',
    permission: P.platform.readCompanies,
    lazy: () => import('@/pages/admin/companies/CompaniesPage'),
    nav: { label: 'nav.companies', icon: Building2, order: 10, primary: true },
  },
  {
    path: 'companies/new',
    portal: 'admin',
    permission: P.platform.writeCompanies,
    lazy: () => import('@/pages/admin/companies/RegisterCompanyPage'),
  },
  {
    path: 'companies/:id',
    portal: 'admin',
    permission: P.platform.readCompanies,
    lazy: () => import('@/pages/admin/companies/CompanyDetailPage'),
  },
  {
    path: 'billing',
    portal: 'admin',
    permission: P.platform.readBilling,
    lazy: () => import('@/pages/admin/billing/BillingPage'),
    nav: { label: 'nav.billing', icon: Receipt, order: 20, primary: true },
  },
  {
    path: 'profile',
    portal: 'admin',
    lazy: profile,
    nav: { label: 'nav.profile', icon: UserRound, order: 900 },
  },
];

/* -------------------------------------------------------------------------------------------- */
/* /app — Company portal (COMPANY_ADMIN, HR_MANAGER, ACCOUNTANT, TEAM_LEAD)                      */
/* -------------------------------------------------------------------------------------------- */

export const COMPANY_ROUTES: RouteManifest[] = [
  {
    path: '',
    portal: 'app',
    lazy: () => import('@/pages/company/DashboardPage'),
    nav: { label: 'nav.dashboard', icon: LayoutDashboard, order: 0, primary: true },
  },
  {
    path: 'team',
    portal: 'app',
    module: 'team',
    permission: P.team.users,
    lazy: () => import('@/pages/company/users/UsersPage'),
    nav: { label: 'nav.team', icon: Users, order: 10, primary: true },
  },
  {
    path: 'hr',
    portal: 'app',
    module: 'hr',
    permission: P.hr.read,
    lazy: placeholder,
    nav: { label: 'nav.hr', icon: Briefcase, order: 20 },
  },
  {
    path: 'attendance',
    portal: 'app',
    module: 'attendance',
    permission: P.attendance.read,
    lazy: () => import('@/pages/company/AttendancePage'),
    nav: { label: 'nav.attendance', icon: CalendarCheck, order: 30, primary: true },
  },
  {
    path: 'payroll',
    portal: 'app',
    module: 'payroll',
    permission: P.payroll.read,
    lazy: placeholder,
    nav: { label: 'nav.payroll', icon: Wallet, order: 40 },
  },
  {
    path: 'tasks',
    portal: 'app',
    module: 'tasks',
    permission: P.tasks.read,
    lazy: placeholder,
    nav: { label: 'nav.tasks', icon: SquareKanban, order: 50, primary: true },
  },
  {
    path: 'comms',
    portal: 'app',
    module: 'comms',
    permission: P.comms.read,
    lazy: placeholder,
    nav: { label: 'nav.comms', icon: MessagesSquare, order: 60 },
  },
  {
    path: 'accounting',
    portal: 'app',
    module: 'accounting',
    permission: P.accounting.read,
    lazy: placeholder,
    nav: { label: 'nav.accounting', icon: Calculator, order: 70 },
  },
  {
    path: 'profile',
    portal: 'app',
    permission: P.core.profile,
    lazy: profile,
    nav: { label: 'nav.profile', icon: UserRound, order: 900 },
  },
  {
    path: 'settings',
    portal: 'app',
    roles: ['COMPANY_ADMIN'],
    permission: P.core.companySettings,
    lazy: placeholder,
    nav: { label: 'nav.settings', icon: Settings, order: 1000 },
  },
];

/* -------------------------------------------------------------------------------------------- */
/* /me — Employee portal (EMPLOYEE)                                                               */
/* -------------------------------------------------------------------------------------------- */

export const EMPLOYEE_ROUTES: RouteManifest[] = [
  {
    path: '',
    portal: 'me',
    lazy: () => import('@/pages/employee/DashboardPage'),
    nav: { label: 'nav.dashboard', icon: LayoutDashboard, order: 0, primary: true },
  },
  {
    path: 'attendance',
    portal: 'me',
    module: 'attendance',
    permission: P.attendance.self,
    lazy: () => import('@/pages/employee/AttendancePage'),
    nav: { label: 'nav.attendance', icon: CalendarCheck, order: 10, primary: true },
  },
  {
    path: 'tasks',
    portal: 'me',
    module: 'tasks',
    permission: P.tasks.read,
    lazy: placeholder,
    nav: { label: 'nav.tasks', icon: SquareKanban, order: 20, primary: true },
  },
  {
    path: 'leave',
    portal: 'me',
    module: 'hr',
    permission: P.hr.requestLeave,
    lazy: placeholder,
    nav: { label: 'nav.leave', icon: CalendarDays, order: 25 },
  },
  {
    path: 'payslips',
    portal: 'me',
    module: 'payroll',
    permission: P.payroll.self,
    lazy: placeholder,
    nav: { label: 'nav.payslips', icon: Wallet, order: 30 },
  },
  {
    path: 'chat',
    portal: 'me',
    module: 'comms',
    permission: P.comms.read,
    lazy: placeholder,
    nav: { label: 'nav.chat', icon: MessagesSquare, order: 35 },
  },
  {
    path: 'profile',
    portal: 'me',
    permission: P.core.profile,
    lazy: profile,
    nav: { label: 'nav.profile', icon: UserRound, order: 40, primary: true },
  },
];

/** Every portal route, used by `buildRoutes`. */
export const ALL_ROUTES: readonly RouteManifest[] = [
  ...ADMIN_ROUTES,
  ...COMPANY_ROUTES,
  ...EMPLOYEE_ROUTES,
];
