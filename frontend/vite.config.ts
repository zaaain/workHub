import { fileURLToPath, URL } from 'node:url';

import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const r = (p: string) => fileURLToPath(new URL(p, import.meta.url));

export const alias = {
  '@app': r('./src/app'),
  '@shared': r('./src/shared'),
  '@features': r('./src/features'),
  '@modules': r('./src/modules'),
  '@portals': r('./src/portals'),
  '@mocks': r('./src/mocks'),
  '@i18n': r('./src/i18n'),
};

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias },
  server: { port: 5173, strictPort: true },
  preview: { port: 4173, strictPort: true },
  build: { sourcemap: true, target: 'es2022' },
});
