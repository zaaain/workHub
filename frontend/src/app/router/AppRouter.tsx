import { useMemo } from 'react';
import { createBrowserRouter, RouterProvider } from 'react-router';

import { useAuth } from '@features/auth/hooks';
import { useTenant } from '@features/tenant/hooks';
import { FullScreenLoader } from '@shared/components/feedback/FullScreenLoader';
import { NavMenuProvider } from '@shared/components/layout/NavMenuContext';

import { buildRoutes } from './buildRoutes';
import { publicRoutes } from './publicRoutes';

/**
 * The router is (re)built from the session: when role/permissions/modules change (login, logout,
 * company switch), a new router is created so disallowed routes simply don't exist.
 */
export function AppRouter() {
  const { status, user, role, permissions } = useAuth();
  const { enabledModules } = useTenant();

  const built = useMemo(
    () => buildRoutes(user, role, permissions, enabledModules),
    [user, role, permissions, enabledModules],
  );

  const router = useMemo(() => {
    const { head, tail } = publicRoutes();
    return createBrowserRouter([...head, ...built.routes, ...tail]);
  }, [built]);

  if (status === 'checking') return <FullScreenLoader />;

  return (
    <NavMenuProvider menu={built.menu}>
      <RouterProvider router={router} />
    </NavMenuProvider>
  );
}
