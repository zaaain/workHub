/** @type {import('@commitlint/types').UserConfig} */
module.exports = {
  extends: ['@commitlint/config-conventional'],
  rules: {
    // Scopes are a recommendation (warning), not a hard rule.
    'scope-enum': [
      1,
      'always',
      [
        'app',
        'auth',
        'tenant',
        'router',
        'ui',
        'layout',
        'api',
        'contracts',
        'mocks',
        'i18n',
        'admin',
        'company',
        'employee',
        'team',
        'hr',
        'attendance',
        'payroll',
        'tasks',
        'comms',
        'accounting',
        'ci',
        'docker',
        'deps',
        'e2e',
        'docs',
      ],
    ],
  },
};
