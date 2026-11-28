import { useSelector } from 'react-redux';

import type { AuthState } from '@/redux/containers/auth/authSlice';
import type { TenantState } from '@/redux/containers/tenant/tenantSlice';
import type { Permission } from '@/types/contracts';

/** Structural state type so features never import the app store (avoids a cycle). */
interface StateWithSession {
  auth: AuthState;
  tenant: TenantState;
}

export function useAuth(): AuthState {
  return useSelector((s: StateWithSession) => s.auth);
}

export function usePermissions(): Permission[] {
  return useSelector((s: StateWithSession) => s.auth.permissions);
}

export function hasPermission(
  permissions: readonly Permission[],
  required: Permission | readonly Permission[],
  mode: 'all' | 'any' = 'all',
) {
  const list: readonly Permission[] = typeof required === 'string' ? [required] : required;
  return mode === 'all'
    ? list.every((p) => permissions.includes(p))
    : list.some((p) => permissions.includes(p));
}

export function useHasPermission(
  required: Permission | readonly Permission[],
  mode: 'all' | 'any' = 'all',
): boolean {
  const permissions = usePermissions();
  return hasPermission(permissions, required, mode);
}
