/*
 * WorkHub API contracts — KEEP IDENTICAL in both projects:
 *   frontend/src/types/contracts/  <->  backend/src/common/contracts/
 * Change both in the same piece of work and bump CONTRACTS_VERSION (version.ts).
 * Long term the backend publishes an OpenAPI spec and the frontend generates these types from it.
 */

/** Every module key. `core` is always on; the rest are sold separately per company. */
export const MODULE_KEYS = [
  'core',
  'team',
  'hr',
  'attendance',
  'payroll',
  'tasks',
  'comms',
  'accounting',
] as const;

export type ModuleKey = (typeof MODULE_KEYS)[number];

export const SELLABLE_MODULE_KEYS = [
  'team',
  'hr',
  'attendance',
  'payroll',
  'tasks',
  'comms',
  'accounting',
] as const satisfies readonly ModuleKey[];

export type SellableModuleKey = (typeof SELLABLE_MODULE_KEYS)[number];

/** A module only works if every module it depends on is enabled too. */
export const MODULE_DEPENDENCIES: Readonly<Record<ModuleKey, readonly ModuleKey[]>> = {
  core: [],
  team: [],
  hr: ['team'],
  attendance: ['team'],
  payroll: ['team', 'attendance'],
  tasks: ['team'],
  comms: ['team'],
  accounting: [],
};

export function isModuleKey(value: unknown): value is ModuleKey {
  return typeof value === 'string' && (MODULE_KEYS as readonly string[]).includes(value);
}

/** Dependencies of `module` that are not enabled (transitively). */
export function missingModuleDependencies(
  module: ModuleKey,
  enabled: readonly ModuleKey[],
): ModuleKey[] {
  const missing = new Set<ModuleKey>();
  const visit = (key: ModuleKey) => {
    for (const dep of MODULE_DEPENDENCIES[key]) {
      if (dep !== 'core' && !enabled.includes(dep)) missing.add(dep);
      visit(dep);
    }
  };
  visit(module);
  return [...missing];
}

/** True if the module is usable: core, or enabled with all of its dependencies enabled. */
export function isModuleActive(module: ModuleKey, enabled: readonly ModuleKey[]): boolean {
  if (module === 'core') return true;
  return enabled.includes(module) && missingModuleDependencies(module, enabled).length === 0;
}

/**
 * List price per company per month for each sellable module, in PKR (`core` is free). These are
 * the defaults the catalog starts with; the Super Admin can change them (see catalog.ts).
 */
export const MODULE_PRICES: Readonly<Record<SellableModuleKey, number>> = {
  team: 5000,
  hr: 8000,
  attendance: 6000,
  payroll: 10000,
  tasks: 4000,
  comms: 4000,
  accounting: 12000,
};

/**
 * Monthly bill for a set of enabled modules. `prices` defaults to the list prices; the API uses
 * the catalog prices the Super Admin sets.
 */
export function monthlyFee(
  enabled: readonly ModuleKey[],
  prices: Readonly<Partial<Record<string, number>>> = MODULE_PRICES,
): number {
  return enabled.reduce((sum, key) => sum + (key === 'core' ? 0 : (prices[key] ?? 0)), 0);
}

/** Enabled modules whose dependencies are missing (for validating a module selection). */
export function invalidModuleSelection(
  enabled: readonly ModuleKey[],
): { module: ModuleKey; missing: ModuleKey[] }[] {
  return enabled
    .map((module) => ({ module, missing: missingModuleDependencies(module, enabled) }))
    .filter((r) => r.missing.length > 0);
}
