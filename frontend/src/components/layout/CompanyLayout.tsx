import { Outlet } from 'react-router';

import { usePortalShell } from '@/hooks/useSession';

import { AppShell } from './AppShell';

export default function CompanyLayout() {
  const shell = usePortalShell('app');
  if (!shell) return null;
  return (
    <AppShell {...shell}>
      <Outlet />
    </AppShell>
  );
}
