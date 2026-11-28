// @ts-check
/**
 * Frontend ESLint config (flat). Includes the layer/module boundary rules documented in README.md.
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
 * Business modules. A module may import from shared/ and features/, never from a sibling module.
 * Keep in sync with SELLABLE_MODULE_KEYS in src/shared/types/contracts/modules.ts.
 */
const MODULE_FOLDERS = ['team', 'hr', 'attendance', 'payroll', 'tasks', 'comms', 'accounting'];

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
            pathGroups: [
              {
                pattern: '@{app,shared,features,modules,portals,mocks,i18n,tests}/**',
                group: 'internal',
              },
              { pattern: '@{app,shared,features,modules,portals}', group: 'internal' },
            ],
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
        // Module import boundary: a module may never import a sibling module.
        'import-x/no-restricted-paths': [
          'error',
          {
            zones: [
              ...MODULE_FOLDERS.map((name) => ({
                target: `./src/modules/${name}`,
                from: './src/modules',
                except: [`./${name}`],
                message: `Module "${name}" must not import from another module. Move shared code to shared/ or features/.`,
              })),
              {
                target: './src/shared',
                from: ['./src/features', './src/modules', './src/portals', './src/app'],
                message:
                  'shared/ is the lowest layer and must not import app, portals, features or modules.',
              },
              {
                target: './src/features',
                from: ['./src/modules', './src/portals'],
                message: 'features/ must not import modules or portals.',
              },
              {
                target: './src/modules',
                from: ['./src/portals', './src/app'],
                message: 'Modules may only import from shared/ and features/.',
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
