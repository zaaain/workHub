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
        'config',
        'common',
        'contracts',
        'guards',
        'database',
        'prisma',
        'jobs',
        'realtime',
        'health',
        'auth',
        'tenants',
        'users',
        'super-admin',
        'billing',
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
        'docs',
      ],
    ],
  },
};
