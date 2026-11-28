import { defineConfig, mergeConfig } from 'vitest/config';

import viteConfig from './vite.config.ts';

export default defineConfig((env) =>
  mergeConfig(
    viteConfig(env),
    defineConfig({
      test: {
        globals: true,
        environment: 'jsdom',
        setupFiles: ['./tests/unit/setup.ts'],
        include: ['src/**/*.test.{ts,tsx}', 'tests/unit/**/*.test.{ts,tsx}'],
        css: false,
        restoreMocks: true,
        coverage: { provider: 'v8', include: ['src/**/*.{ts,tsx}'] },
      },
    }),
  ),
);
