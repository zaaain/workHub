import { Calculator } from 'lucide-react';

import type { RouteManifest } from '@shared/types/routes';

import { ACCOUNTING_PERMISSIONS } from './permissions';

// Pages are placeholders until the module is built (see roadmap). Replace with ./pages/*.
const placeholder = () => import('@shared/components/feedback/PlaceholderPage');

/** Every route the Accounting module contributes, in any portal. */
export const routes: RouteManifest[] = [
  {
    path: 'accounting',
    portal: 'app',
    module: 'accounting',
    permission: ACCOUNTING_PERMISSIONS.read,
    lazy: placeholder,
    nav: { label: 'nav.accounting', icon: Calculator, order: 70 },
  },
];
