import { reactApp } from '@workhub/eslint-config';

export default [
  { ignores: ['playwright-report/**', 'test-results/**'] },
  ...reactApp({
    tsconfigRootDir: import.meta.dirname,
    tailwindEntryPoint: 'src/styles/globals.css',
  }),
];
