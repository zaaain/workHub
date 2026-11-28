import { fileURLToPath, URL } from 'node:url';

import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

import { parseEnv } from './src/shared/config/envSchema.ts';

const r = (p: string) => fileURLToPath(new URL(p, import.meta.url));

export const alias = {
  '@app': r('./src/app'),
  '@shared': r('./src/shared'),
  '@features': r('./src/features'),
  '@modules': r('./src/modules'),
  '@portals': r('./src/portals'),
  '@mocks': r('./src/mocks'),
  '@i18n': r('./src/i18n'),
  '@tests': r('./tests/unit'),
};

export default defineConfig(({ command, mode }) => {
  if (command === 'build') {
    // Fail the build (not just the running app) on invalid config.
    parseEnv({ ...loadEnv(mode, process.cwd(), 'VITE_') });
  }
  return {
    plugins: [react(), tailwindcss()],
    resolve: { alias },
    server: {
      port: 5173,
      strictPort: true,
      // With VITE_USE_MOCKS=false the dev server forwards API + Socket.IO traffic to the backend
      // (a separate project), so the browser stays same-origin and no CORS is needed locally.
      // With mocks on, MSW answers in the browser before requests reach this proxy.
      proxy: {
        '/api': {
          target: process.env.DEV_API_PROXY_TARGET ?? 'http://localhost:3000',
          changeOrigin: true,
        },
        '/socket.io': {
          target: process.env.DEV_API_PROXY_TARGET ?? 'http://localhost:3000',
          ws: true,
          changeOrigin: true,
        },
      },
    },
    preview: { port: 4173, strictPort: true },
    build: { sourcemap: true, target: 'es2022' },
  };
});
