import { Users } from 'lucide-react';

import type { RouteManifest } from '@shared/types/routes';

import { TEAM_PERMISSIONS } from './permissions';

// Pages are placeholders until the module is built (see roadmap). Replace with ./pages/*.
const placeholder = () => import('@shared/components/feedback/PlaceholderPage');

/** Every route the Team Members module contributes, in any portal. */
export const routes: RouteManifest[] = [
  {
    path: 'team',
    portal: 'app',
    module: 'team',
    permission: TEAM_PERMISSIONS.read,
    lazy: placeholder,
    nav: { label: 'nav.team', icon: Users, order: 10, primary: true },
  },
];
