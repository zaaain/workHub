import { Navigate, type RouteObject } from 'react-router';

import { useAuth } from '@/hooks/useAuth';
import { NotFoundPage } from '@/pages/errors/NotFoundPage';
import { RouteErrorPage } from '@/pages/errors/RouteErrorPage';
import type { LazyPage } from '@/types/routes';
import { homePathForRole } from '@/utils/redirect';

import { GuestRoute } from './guards/GuestRoute';
import { AUTH_ROUTES, DEV_ROUTES } from './routes';

function RootRedirect() {
  const { status, role } = useAuth();
  if (status === 'authenticated' && role) return <Navigate to={homePathForRole(role)} replace />;
  return <Navigate to="/login" replace />;
}

const page =
  (load: LazyPage): RouteObject['lazy'] =>
  async () => ({
    Component: (await load()).default,
  });

/** Login, forgot/reset password: only for signed-out users (GuestRoute redirects the rest). */
export const guestRoutes: RouteObject = {
  element: <GuestRoute />,
  errorElement: <RouteErrorPage />,
  children: AUTH_ROUTES.map((r) => ({ path: r.path, lazy: page(r.lazy) })),
};

export function publicRoutes(): { head: RouteObject[]; tail: RouteObject[] } {
  return {
    head: [
      { path: '/', element: <RootRedirect />, errorElement: <RouteErrorPage /> },
      guestRoutes,
      ...DEV_ROUTES.map((r) => ({
        path: r.path,
        errorElement: <RouteErrorPage />,
        lazy: page(r.lazy),
      })),
    ],
    tail: [{ path: '*', element: <NotFoundPage /> }],
  };
}
