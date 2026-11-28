import { useCallback } from 'react';

import { useLogoutMutation } from './authApi';

/**
 * Sign out and land on a clean /login (no `redirect` back to the page you left).
 * The router is rebuilt from the new (anonymous) session, so we set the URL first.
 */
export function useSignOut() {
  const [logout] = useLogoutMutation();
  return useCallback(async () => {
    window.history.replaceState(null, '', '/login');
    await logout()
      .unwrap()
      .catch(() => undefined);
  }, [logout]);
}
