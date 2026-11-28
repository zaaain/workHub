import { type ReactNode } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router';

import { useAuth } from '@features/auth/hooks';
import { FullScreenLoader } from '@shared/components/feedback/FullScreenLoader';

/** Requires a session. Unauthenticated users go to /login?redirect=<current path>. */
export function ProtectedRoute({ children }: { children?: ReactNode }) {
  const { status } = useAuth();
  const location = useLocation();

  if (status === 'checking') return <FullScreenLoader />;
  if (status !== 'authenticated') {
    const redirect = `${location.pathname}${location.search}${location.hash}`;
    return <Navigate to={`/login?redirect=${encodeURIComponent(redirect)}`} replace />;
  }
  return <>{children ?? <Outlet />}</>;
}
