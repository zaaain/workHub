import 'reflect-metadata';

import { existsSync } from 'node:fs';

import { ConsoleLogger, Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';

import { AppModule } from './app.module.js';
import { parseEnv } from './config/env.schema.js';
import { RedisIoAdapter } from './realtime/redis-io.adapter.js';
import { setupApp } from './setup-app.js';

async function bootstrap(): Promise<void> {
  // Local dev convenience: read .env if present. Containers pass real environment variables.
  if (existsSync('.env')) process.loadEnvFile('.env');
  // Fail fast: an invalid environment stops the process with a readable list of problems.
  const env = parseEnv(process.env);

  const app = await NestFactory.create(AppModule.register(env), {
    logger: new ConsoleLogger({ json: env.NODE_ENV === 'production', prefix: 'WorkHub' }),
    bufferLogs: true,
  });
  setupApp(app, env);

  const ioAdapter = new RedisIoAdapter(app, env.CORS_ORIGINS);
  await ioAdapter.connectToRedis(env.REDIS_URL);
  app.useWebSocketAdapter(ioAdapter);

  await app.listen(env.PORT, '0.0.0.0');
  Logger.log(`API listening on :${env.PORT} (/api/v1, docs at /api/docs)`, 'Bootstrap');
}

bootstrap().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
