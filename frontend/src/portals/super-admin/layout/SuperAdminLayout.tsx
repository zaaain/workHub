import { Outlet } from 'react-router';

import { usePortalShell } from '@features/auth/useSession';
import { AppShell } from '@shared/components/layout/AppShell';

export default function SuperAdminLayout() {
  const shell = usePortalShell('admin');
  if (!shell) return null;
  return (
    <AppShell {...shell}>
      <Outlet />
    </AppShell>
  );
}
