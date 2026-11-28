import { Outlet } from 'react-router';

import { usePortalShell } from '@/hooks/useSession';

import { AppShell } from './AppShell';

export default function SuperAdminLayout() {
  const shell = usePortalShell('admin');
  if (!shell) return null;
  return (
    <AppShell {...shell}>
      <Outlet />
    </AppShell>
  );
}
