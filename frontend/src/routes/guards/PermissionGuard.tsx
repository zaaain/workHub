import { type ReactNode } from 'react';
import { Outlet } from 'react-router';

import { useAuth, useHasPermission } from '@/hooks/useAuth';
import { ForbiddenPage } from '@/pages/errors/ForbiddenPage';
import type { Permission } from '@/types/contracts';
import { homePathForRole } from '@/utils/redirect';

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
