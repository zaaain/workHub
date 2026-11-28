import { useSelector } from 'react-redux';

import type { Permission } from '@shared/types/contracts';

import type { TenantState } from '../tenant/tenantSlice';
import type { AuthState } from './authSlice';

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
