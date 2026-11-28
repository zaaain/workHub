import { type ReactNode } from 'react';
import { Navigate, Outlet, useSearchParams } from 'react-router';

import { FullScreenLoader } from '@/components/common/FullScreenLoader';
import { useAuth } from '@/hooks/useAuth';
import { postLoginPath } from '@/utils/redirect';

/**
 * For login / forgot / reset pages. Once authenticated, sends the user to their portal
 * (or the `redirect` param if it belongs to that portal). This is also how login redirects.
 */
export function GuestRoute({ children }: { children?: ReactNode }) {
  const { status, role } = useAuth();
  const [params] = useSearchParams();

  if (status === 'checking') return <FullScreenLoader />;
  if (status === 'authenticated' && role) {
    return <Navigate to={postLoginPath(role, params.get('redirect'))} replace />;
  }
  return <>{children ?? <Outlet />}</>;
}
