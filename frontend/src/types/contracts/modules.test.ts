import {
  invalidModuleSelection,
  isModuleActive,
  MODULE_DEPENDENCIES,
  MODULE_KEYS,
  missingModuleDependencies,
  monthlyFee,
  SELLABLE_MODULE_KEYS,
} from './modules.js';

describe('module contracts', () => {
  it('core is always active and never sold', () => {
    expect(isModuleActive('core', [])).toBe(true);
    expect(SELLABLE_MODULE_KEYS).not.toContain('core');
    expect(MODULE_KEYS).toEqual(['core', ...SELLABLE_MODULE_KEYS]);
  });

  it('declares the product dependency rules', () => {
    expect(MODULE_DEPENDENCIES.hr).toEqual(['team']);
    expect(MODULE_DEPENDENCIES.attendance).toEqual(['team']);
    expect(MODULE_DEPENDENCIES.tasks).toEqual(['team']);
    expect(MODULE_DEPENDENCIES.comms).toEqual(['team']);
    expect(MODULE_DEPENDENCIES.payroll).toEqual(['team', 'attendance']);
  });

  it('a module is active only with all its dependencies', () => {
    expect(isModuleActive('hr', ['hr'])).toBe(false);
    expect(isModuleActive('hr', ['team', 'hr'])).toBe(true);
    expect(isModuleActive('payroll', ['team', 'payroll'])).toBe(false);
    expect(isModuleActive('payroll', ['team', 'attendance', 'payroll'])).toBe(true);
    expect(isModuleActive('accounting', ['accounting'])).toBe(true);
  });

  it('reports missing dependencies transitively', () => {
    expect(missingModuleDependencies('payroll', ['payroll'])).toEqual(['team', 'attendance']);
    expect(missingModuleDependencies('payroll', ['team', 'payroll'])).toEqual(['attendance']);
    expect(missingModuleDependencies('tasks', ['team', 'tasks'])).toEqual([]);
  });

  it('prices a company by its enabled modules (core is free)', () => {
    expect(monthlyFee(['core'])).toBe(0);
    expect(monthlyFee(['core', 'team', 'attendance'])).toBe(11000);
  });

  it('lists modules whose dependencies are missing', () => {
    expect(invalidModuleSelection(['core', 'team', 'payroll'])).toEqual([
      { module: 'payroll', missing: ['attendance'] },
    ]);
    expect(invalidModuleSelection(['core', 'team', 'attendance', 'payroll'])).toEqual([]);
  });
});
