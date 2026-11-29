import { existsSync } from 'node:fs';

import { defineConfig } from 'prisma/config';

// Prisma 7 no longer reads .env by itself. Load it when present (CI/Docker pass real env vars).
if (existsSync('.env')) process.loadEnvFile('.env');

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  datasource: {
    // `prisma generate` doesn't need a database; migrate/studio do and will fail clearly without one.
    url: process.env.DATABASE_URL ?? 'postgresql://localhost:5432/set-DATABASE_URL',
  },
});
