/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_APP_NAME: string;
  readonly VITE_APP_ENV: string;
  readonly VITE_APP_VERSION: string;
  readonly VITE_API_BASE_URL: string;
  readonly VITE_SOCKET_URL: string;
  readonly VITE_API_TIMEOUT_MS: string;
  readonly VITE_USE_MOCKS: string;
  readonly VITE_TENANT_MODE: string;
  readonly VITE_ROOT_DOMAIN: string;
  readonly VITE_DEFAULT_LOCALE: string;
  readonly VITE_ENABLE_DEVTOOLS: string;
  readonly VITE_SENTRY_DSN: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
