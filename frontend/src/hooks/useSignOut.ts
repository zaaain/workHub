import { useCallback } from 'react';

import { useLogoutMutation } from '@/redux/containers/auth/authApi';

/**
 * Sign out. `loggedOut` sets `reason: 'logout'`, so ProtectedRoute sends the user to a clean
 * /login (no ?redirect= back to the page they left), deterministically, whichever router renders.
 */
export function useSignOut() {
  const [logout] = useLogoutMutation();
  return useCallback(async () => {
    await logout()
      .unwrap()
      .catch(() => undefined);
  }, [logout]);
}
