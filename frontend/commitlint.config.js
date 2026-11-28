export default {
  extends: ['@commitlint/config-conventional'],
  rules: {
    'scope-enum': [
      1,
      'always',
      [
        'repo',
        'web',
        'ui',
        'auth',
        'tenant',
        'router',
        'mocks',
        'ci',
        'docker',
        'deps',
        'types',
        'eslint',
        'e2e',
        'docs',
        'i18n',
      ],
    ],
  },
};
