import { CalendarCheck } from 'lucide-react';

import type { RouteManifest } from '@shared/types/routes';

import { ATTENDANCE_PERMISSIONS } from './permissions';

// Pages are placeholders until the module is built (see roadmap). Replace with ./pages/*.
const placeholder = () => import('@shared/components/feedback/PlaceholderPage');

/** Every route the Attendance module contributes, in any portal. */
export const routes: RouteManifest[] = [
  {
    path: 'attendance',
    portal: 'app',
    module: 'attendance',
    permission: ATTENDANCE_PERMISSIONS.read,
    lazy: placeholder,
    nav: { label: 'nav.attendance', icon: CalendarCheck, order: 30, primary: true },
  },
  {
    path: 'attendance',
    portal: 'me',
    module: 'attendance',
    permission: ATTENDANCE_PERMISSIONS.self,
    lazy: placeholder,
    nav: { label: 'nav.attendance', icon: CalendarCheck, order: 10, primary: true },
  },
];
