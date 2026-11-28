import { Briefcase, CalendarDays } from 'lucide-react';

import type { RouteManifest } from '@shared/types/routes';

import { HR_PERMISSIONS } from './permissions';

// Pages are placeholders until the module is built (see roadmap). Replace with ./pages/*.
const placeholder = () => import('@shared/components/feedback/PlaceholderPage');

/** Every route the HR module contributes, in any portal. */
export const routes: RouteManifest[] = [
  {
    path: 'hr',
    portal: 'app',
    module: 'hr',
    permission: HR_PERMISSIONS.read,
    lazy: placeholder,
    nav: { label: 'nav.hr', icon: Briefcase, order: 20 },
  },
  {
    path: 'leave',
    portal: 'me',
    module: 'hr',
    permission: HR_PERMISSIONS.requestLeave,
    lazy: placeholder,
    nav: { label: 'nav.leave', icon: CalendarDays, order: 25 },
  },
];
