import { useSelector } from 'react-redux';

import type { TenantState } from '@/redux/containers/tenant/tenantSlice';
import { isModuleActive, missingModuleDependencies, type ModuleKey } from '@/types/contracts';

interface StateWithTenant {
  tenant: TenantState;
}

export function useTenant(): TenantState {
  return useSelector((s: StateWithTenant) => s.tenant);
}

/** True if the module is usable: `core`, or enabled together with all of its dependencies. */
export function useModuleEnabled(module: ModuleKey): boolean {
  return useSelector((s: StateWithTenant) => isModuleActive(module, s.tenant.enabledModules));
}

/** Modules that must also be enabled before `module` works (e.g. payroll needs attendance). */
export function useMissingModuleDependencies(module: ModuleKey): ModuleKey[] {
  const enabled = useSelector((s: StateWithTenant) => s.tenant.enabledModules);
  return missingModuleDependencies(module, enabled);
}
