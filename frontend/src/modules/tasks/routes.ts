import { SquareKanban } from 'lucide-react';

import type { RouteManifest } from '@shared/types/routes';

import { TASKS_PERMISSIONS } from './permissions';

// Pages are placeholders until the module is built (see roadmap). Replace with ./pages/*.
const placeholder = () => import('@shared/components/feedback/PlaceholderPage');

/** Every route the Task Board module contributes, in any portal. */
export const routes: RouteManifest[] = [
  {
    path: 'tasks',
    portal: 'app',
    module: 'tasks',
    permission: TASKS_PERMISSIONS.read,
    lazy: placeholder,
    nav: { label: 'nav.tasks', icon: SquareKanban, order: 50, primary: true },
  },
  {
    path: 'tasks',
    portal: 'me',
    module: 'tasks',
    permission: TASKS_PERMISSIONS.read,
    lazy: placeholder,
    nav: { label: 'nav.tasks', icon: SquareKanban, order: 20, primary: true },
  },
];
