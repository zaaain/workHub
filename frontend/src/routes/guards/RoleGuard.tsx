import { type ReactNode } from 'react';
import { Outlet } from 'react-router';

import { useAuth } from '@/hooks/useAuth';
import { ForbiddenPage } from '@/pages/errors/ForbiddenPage';
import type { Role } from '@/types/contracts';
import { homePathForRole } from '@/utils/redirect';

/** Renders the 403 page if the user's role is not in `roles`. */
export function RoleGuard({ roles, children }: { roles: readonly Role[]; children?: ReactNode }) {
  const { role } = useAuth();
  if (!role || !roles.includes(role)) {
    return <ForbiddenPage homeHref={role ? homePathForRole(role) : '/'} />;
  }
  return <>{children ?? <Outlet />}</>;
}
