/** @type {import('@commitlint/types').UserConfig} */
module.exports = {
  extends: ['@commitlint/config-conventional'],
  rules: {
    'scope-enum': [
      1,
      'always',
      [
        'repo',
        'frontend',
        'backend',
        'shared',
        'ui',
        'auth',
        'tenant',
        'router',
        'mocks',
        'ci',
        'docker',
        'deps',
        'eslint',
        'e2e',
        'docs',
        'i18n',
      ],
    ],
  },
};
