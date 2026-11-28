import { Outlet } from 'react-router';

import { usePortalShell } from '@features/auth/useSession';
import { AppShell } from '@shared/components/layout/AppShell';

export default function EmployeeLayout() {
  const shell = usePortalShell('me');
  if (!shell) return null;
  return (
    <AppShell {...shell}>
      <Outlet />
    </AppShell>
  );
}
