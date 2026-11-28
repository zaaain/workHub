import { type ReactNode } from 'react';
import { Outlet } from 'react-router';

import type { Permission } from '@workhub/shared-types';

import { useAuth, useHasPermission } from '@features/auth/hooks';
import { homePathForRole } from '@features/auth/redirect';
import { ForbiddenPage } from '@shared/errors/ForbiddenPage';

/** Renders the 403 page unless the user holds `permission` (all of them, or any with mode="any"). */
export function PermissionGuard({
  permission,
  mode = 'all',
  children,
}: {
  permission: Permission | readonly Permission[];
  mode?: 'all' | 'any';
  children?: ReactNode;
}) {
  const allowed = useHasPermission(permission, mode);
  const { role } = useAuth();
  if (!allowed) return <ForbiddenPage homeHref={role ? homePathForRole(role) : '/'} />;
  return <>{children ?? <Outlet />}</>;
}
