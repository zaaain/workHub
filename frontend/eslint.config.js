// @ts-check
/**
 * Frontend ESLint config (flat). Includes the folder boundary rules documented in CLAUDE.md.
 */
import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import { createTypeScriptImportResolver } from 'eslint-import-resolver-typescript';
import betterTailwind from 'eslint-plugin-better-tailwindcss';
import importX from 'eslint-plugin-import-x';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import react from 'eslint-plugin-react';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

/**
 * @param {{ tsconfigRootDir: string }} opts
 * @returns {import('typescript-eslint').ConfigArray}
 */
function base({ tsconfigRootDir }) {
  return tseslint.config(
    { ignores: ['dist/**', 'coverage/**', 'node_modules/**', '**/*.d.ts', 'public/**'] },
    js.configs.recommended,
    ...tseslint.configs.strictTypeChecked,
    ...tseslint.configs.stylisticTypeChecked,
    {
      languageOptions: {
        parserOptions: { projectService: true, tsconfigRootDir },
      },
    },
    importX.flatConfigs.recommended,
    importX.flatConfigs.typescript,
    {
      settings: {
        'import-x/resolver-next': [createTypeScriptImportResolver({ alwaysTryTypes: true })],
      },
      rules: {
        '@typescript-eslint/no-explicit-any': 'error',
        // `void` as a type argument is idiomatic in RTK Query (`build.query<Res, void>`).
        '@typescript-eslint/no-invalid-void-type': 'off',
        '@typescript-eslint/consistent-type-imports': [
          'error',
          { fixStyle: 'inline-type-imports' },
        ],
        '@typescript-eslint/no-unused-vars': [
          'error',
          { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
        ],
        '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
        '@typescript-eslint/no-confusing-void-expression': [
          'error',
          { ignoreArrowShorthand: true },
        ],
        '@typescript-eslint/no-misused-promises': [
          'error',
          { checksVoidReturn: { attributes: false } },
        ],
        'import-x/no-duplicates': ['error', { 'prefer-inline': true }],
        'import-x/no-named-as-default-member': 'off',
        'import-x/order': [
          'error',
          {
            groups: ['builtin', 'external', 'internal', ['parent', 'sibling', 'index'], 'type'],
            pathGroups: [{ pattern: '@{,tests}/**', group: 'internal' }],
            pathGroupsExcludedImportTypes: ['builtin'],
            'newlines-between': 'always',
            alphabetize: { order: 'asc', caseInsensitive: true },
          },
        ],
      },
    },
    {
      files: ['**/*.js', '**/*.mjs', '**/*.cjs'],
      ...tseslint.configs.disableTypeChecked,
    },
    prettier,
  );
}

/**
 * @param {{ tsconfigRootDir: string, tailwindEntryPoint: string }} opts
 * @returns {import('typescript-eslint').ConfigArray}
 */
function reactApp({ tsconfigRootDir, tailwindEntryPoint }) {
  return tseslint.config(
    ...base({ tsconfigRootDir }),
    {
      files: ['**/*.{ts,tsx}'],
      ...react.configs.flat.recommended,
      settings: { react: { version: 'detect' } },
      languageOptions: {
        ...react.configs.flat.recommended?.languageOptions,
        globals: { ...globals.browser },
      },
    },
    { files: ['**/*.{ts,tsx}'], ...react.configs.flat['jsx-runtime'] },
    { files: ['**/*.{ts,tsx}'], ...reactHooks.configs.flat['recommended-latest'] },
    { files: ['**/*.{ts,tsx}'], ...jsxA11y.flatConfigs.recommended },
    {
      files: ['**/*.{ts,tsx}'],
      ...betterTailwind.configs['correctness-error'],
      settings: {
        'better-tailwindcss': { entryPoint: tailwindEntryPoint },
      },
      rules: {
        ...betterTailwind.configs['correctness-error'].rules,
        // Allow custom component classes and data-/aria- state selectors defined in globals.css.
        'better-tailwindcss/no-unknown-classes': [
          'error',
          { ignore: ['^toaster$', '^group$', '^peer$'] },
        ],
      },
    },
    {
      files: ['**/*.{ts,tsx}'],
      rules: {
        'react/prop-types': 'off',
        // Repo boundary: the frontend talks to the backend over HTTP only, never by importing it.
        'no-restricted-imports': [
          'error',
          {
            patterns: [
              {
                group: ['**/backend/**', '@workhub/backend', '@workhub/backend/*'],
                message:
                  'The frontend must never import backend code. Use the HTTP API (VITE_API_BASE_URL).',
              },
            ],
          },
        ],
        // Folder boundaries: low-level folders never import the folders that use them.
        'import-x/no-restricted-paths': [
          'error',
          {
            zones: [
              {
                target: ['./src/types', './src/constants', './src/config', './src/utils'],
                from: [
                  './src/components',
                  './src/pages',
                  './src/routes',
                  './src/redux',
                  './src/providers',
                  './src/hooks',
                  './src/mocks',
                ],
                message:
                  'types/, constants/, config/ and utils/ are the base layer: they must not import UI, pages, routes, redux or hooks.',
              },
              {
                target: './src/redux',
                from: ['./src/components', './src/pages', './src/routes', './src/providers'],
                message: 'redux/ holds state and API calls only: no components, pages or routes.',
              },
              {
                target: './src/components',
                from: ['./src/pages', './src/routes', './src/providers'],
                message:
                  'components/ are reusable building blocks: they must not import pages or routes.',
              },
              {
                target: './src/pages',
                from: ['./src/routes', './src/providers'],
                message:
                  'Pages are registered in routes/routes.ts; they must not import the router.',
              },
            ],
          },
        ],
      },
    },
  );
}

export default [
  { ignores: ['playwright-report/**', 'test-results/**'] },
  ...reactApp({
    tsconfigRootDir: import.meta.dirname,
    tailwindEntryPoint: 'src/styles/globals.css',
  }),
  // Tooling config files import plugins by their conventional default names.
  { files: ['*.config.{js,ts}'], rules: { 'import-x/no-named-as-default': 'off' } },
  // Node-side tooling (configs, scripts) runs in Node, not the browser.
  {
    files: ['*.{js,cjs,mjs}', 'scripts/**/*.{js,mjs}'],
    languageOptions: { globals: { ...globals.node } },
  },
];
