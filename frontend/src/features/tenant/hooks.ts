import { useSelector } from 'react-redux';

import type { ModuleKey } from '@workhub/shared-types';

import type { TenantState } from './tenantSlice';

interface StateWithTenant {
  tenant: TenantState;
}

export function useTenant(): TenantState {
  return useSelector((s: StateWithTenant) => s.tenant);
}

export function useModuleEnabled(module: ModuleKey): boolean {
  return useSelector((s: StateWithTenant) => s.tenant.enabledModules.includes(module));
}
