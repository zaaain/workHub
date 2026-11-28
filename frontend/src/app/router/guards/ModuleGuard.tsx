import { type ReactNode } from 'react';
import { Outlet } from 'react-router';

import { useAuth } from '@features/auth/hooks';
import { homePathForRole } from '@features/auth/redirect';
import { useMissingModuleDependencies, useModuleEnabled } from '@features/tenant/hooks';
import { UpgradePage } from '@shared/errors/UpgradePage';
import type { ModuleKey } from '@shared/types/contracts';

/**
 * Renders the Upgrade page unless the company has `module` enabled AND every module it depends on
 * (hr/attendance/tasks/comms need team; payroll needs team + attendance).
 */
export function ModuleGuard({ module, children }: { module: ModuleKey; children?: ReactNode }) {
  const active = useModuleEnabled(module);
  const missing = useMissingModuleDependencies(module);
  const { role } = useAuth();
  if (!active)
    return (
      <UpgradePage
        module={module}
        missingDependencies={missing}
        homeHref={role ? homePathForRole(role) : '/'}
      />
    );
  return <>{children ?? <Outlet />}</>;
}
