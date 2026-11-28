import { type ReactNode } from 'react';
import { Outlet } from 'react-router';

import type { ModuleKey } from '@workhub/shared-types';

import { useAuth } from '@features/auth/hooks';
import { homePathForRole } from '@features/auth/redirect';
import { useModuleEnabled } from '@features/tenant/hooks';
import { UpgradePage } from '@shared/errors/UpgradePage';

/** Renders the Upgrade page if the company doesn't have `module` enabled. */
export function ModuleGuard({ module, children }: { module: ModuleKey; children?: ReactNode }) {
  const enabled = useModuleEnabled(module);
  const { role } = useAuth();
  if (!enabled)
    return <UpgradePage module={module} homeHref={role ? homePathForRole(role) : '/'} />;
  return <>{children ?? <Outlet />}</>;
}
