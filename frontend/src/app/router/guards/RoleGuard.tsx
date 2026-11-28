import { type ReactNode } from 'react';
import { Outlet } from 'react-router';

import { useAuth } from '@features/auth/hooks';
import { homePathForRole } from '@features/auth/redirect';
import { ForbiddenPage } from '@shared/errors/ForbiddenPage';
import type { Role } from '@shared/types/contracts';

/** Renders the 403 page if the user's role is not in `roles`. */
export function RoleGuard({ roles, children }: { roles: readonly Role[]; children?: ReactNode }) {
  const { role } = useAuth();
  if (!role || !roles.includes(role)) {
    return <ForbiddenPage homeHref={role ? homePathForRole(role) : '/'} />;
  }
  return <>{children ?? <Outlet />}</>;
}
