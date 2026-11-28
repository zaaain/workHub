import { defineConfig, devices } from '@playwright/test';

const PORT = 4173;
const isCI = Boolean(process.env.CI);
/** Point at an already-running app (e.g. the Docker image) instead of starting `vite preview`. */
const externalBaseUrl = process.env.E2E_BASE_URL;

/**
 * E2E runs against a production build served by `vite preview`, with MSW mocks enabled
 * via `--mode test` (.env.test). Same artefact shape as the Docker image.
 */
export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 2 : 0,
  ...(isCI ? { workers: 2 } : {}),
  reporter: isCI
    ? [['github'], ['html', { open: 'never' }]]
    : [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: externalBaseUrl ?? `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    serviceWorkers: 'allow',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] }, testMatch: /responsive\.spec\.ts/ },
  ],
  ...(externalBaseUrl
    ? {}
    : {
        webServer: {
          command: `pnpm exec vite build --mode test && pnpm exec vite preview --port ${PORT} --strictPort`,
          url: `http://localhost:${PORT}/login`,
          reuseExistingServer: !isCI,
          timeout: 120_000,
        },
      }),
});
