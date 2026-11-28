import { Wallet } from 'lucide-react';

import type { RouteManifest } from '@shared/types/routes';

import { PAYROLL_PERMISSIONS } from './permissions';

// Pages are placeholders until the module is built (see roadmap). Replace with ./pages/*.
const placeholder = () => import('@shared/components/feedback/PlaceholderPage');

/** Every route the Payroll module contributes, in any portal. */
export const routes: RouteManifest[] = [
  {
    path: 'payroll',
    portal: 'app',
    module: 'payroll',
    permission: PAYROLL_PERMISSIONS.read,
    lazy: placeholder,
    nav: { label: 'nav.payroll', icon: Wallet, order: 40 },
  },
  {
    path: 'payslips',
    portal: 'me',
    module: 'payroll',
    permission: PAYROLL_PERMISSIONS.self,
    lazy: placeholder,
    nav: { label: 'nav.payslips', icon: Wallet, order: 30 },
  },
];
