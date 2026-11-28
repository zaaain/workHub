import 'reflect-metadata';

import { writeFileSync } from 'node:fs';

import { NestFactory } from '@nestjs/core';

import { AppModule } from './app.module.js';
import { parseEnv } from './config/env.schema.js';
import { buildOpenApiDocument, setupApp } from './setup-app.js';

/**
 * Writes openapi.json without starting the server or touching Postgres/Redis.
 * The frontend will generate its API types from this file (long-term contract plan).
 */
async function exportOpenApi(): Promise<void> {
  const env = parseEnv({
    DATABASE_URL: 'postgresql://openapi:openapi@localhost:5432/openapi',
    REDIS_URL: 'redis://localhost:6379',
    JWT_ACCESS_SECRET: 'openapi-export-access-secret-0000000000',
    JWT_REFRESH_SECRET: 'openapi-export-refresh-secret-000000000',
    CORS_ORIGINS: 'http://localhost',
    SMTP_HOST: 'localhost',
    APP_VERSION: process.env.npm_package_version ?? '0.0.0',
  });
  const app = await NestFactory.create(AppModule.register(env, { infrastructure: false }), {
    logger: false,
  });
  setupApp(app, env);
  await app.init();
  const out = process.argv[2] ?? 'openapi.json';
  writeFileSync(out, `${JSON.stringify(buildOpenApiDocument(app, env), null, 2)}\n`);
  await app.close();
  console.log(`OpenAPI written to ${out}`);
}

void exportOpenApi();
