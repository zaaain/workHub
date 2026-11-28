import { type ReactNode } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router';

import { useAuth } from '@features/auth/hooks';
import { FullScreenLoader } from '@shared/components/feedback/FullScreenLoader';

/**
 * Requires a session. Unauthenticated users go to /login?redirect=<current path>,
 * except right after an explicit logout (plain /login).
 */
export function ProtectedRoute({ children }: { children?: ReactNode }) {
  const { status, reason } = useAuth();
  const location = useLocation();

  if (status === 'checking') return <FullScreenLoader />;
  if (status !== 'authenticated') {
    if (reason === 'logout') return <Navigate to="/login" replace />;
    const redirect = `${location.pathname}${location.search}${location.hash}`;
    return <Navigate to={`/login?redirect=${encodeURIComponent(redirect)}`} replace />;
  }
  return <>{children ?? <Outlet />}</>;
}
