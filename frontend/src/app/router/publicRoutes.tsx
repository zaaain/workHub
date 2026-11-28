import { Navigate, type RouteObject } from 'react-router';

import { useAuth } from '@features/auth/hooks';
import { homePathForRole } from '@features/auth/redirect';
import { NotFoundPage } from '@shared/errors/NotFoundPage';
import { RouteErrorPage } from '@shared/errors/RouteErrorPage';

import { GuestRoute } from './guards/GuestRoute';

function RootRedirect() {
  const { status, role } = useAuth();
  if (status === 'authenticated' && role) return <Navigate to={homePathForRole(role)} replace />;
  return <Navigate to="/login" replace />;
}

const page =
  (load: () => Promise<{ default: React.ComponentType }>): RouteObject['lazy'] =>
  async () => ({
    Component: (await load()).default,
  });

export const guestRoutes: RouteObject = {
  element: <GuestRoute />,
  errorElement: <RouteErrorPage />,
  children: [
    { path: '/login', lazy: page(() => import('@features/auth/pages/LoginPage')) },
    {
      path: '/forgot-password',
      lazy: page(() => import('@features/auth/pages/ForgotPasswordPage')),
    },
    { path: '/reset-password', lazy: page(() => import('@features/auth/pages/ResetPasswordPage')) },
  ],
};

/** `/dev/ui` exists only when VITE_APP_ENV=local (statically replaced, so it is tree-shaken elsewhere). */
const devRoutes: RouteObject[] =
  import.meta.env.VITE_APP_ENV === 'local'
    ? [
        {
          path: '/dev/ui',
          errorElement: <RouteErrorPage />,
          lazy: page(() => import('../../dev/UiShowcasePage')),
        },
      ]
    : [];

export function publicRoutes(): { head: RouteObject[]; tail: RouteObject[] } {
  return {
    head: [
      { path: '/', element: <RootRedirect />, errorElement: <RouteErrorPage /> },
      guestRoutes,
      ...devRoutes,
    ],
    tail: [{ path: '*', element: <NotFoundPage /> }],
  };
}
