import { MessagesSquare } from 'lucide-react';

import type { RouteManifest } from '@shared/types/routes';

import { COMMS_PERMISSIONS } from './permissions';

// Pages are placeholders until the module is built (see roadmap). Replace with ./pages/*.
const placeholder = () => import('@shared/components/feedback/PlaceholderPage');

/** Every route the Communication Hub module contributes, in any portal. */
export const routes: RouteManifest[] = [
  {
    path: 'comms',
    portal: 'app',
    module: 'comms',
    permission: COMMS_PERMISSIONS.read,
    lazy: placeholder,
    nav: { label: 'nav.comms', icon: MessagesSquare, order: 60 },
  },
  {
    path: 'chat',
    portal: 'me',
    module: 'comms',
    permission: COMMS_PERMISSIONS.read,
    lazy: placeholder,
    nav: { label: 'nav.chat', icon: MessagesSquare, order: 35 },
  },
];
