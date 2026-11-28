import { Outlet } from 'react-router';

import { usePortalShell } from '@/hooks/useSession';

import { AppShell } from './AppShell';

export default function EmployeeLayout() {
  const shell = usePortalShell('me');
  if (!shell) return null;
  return (
    <AppShell {...shell}>
      <Outlet />
    </AppShell>
  );
}
