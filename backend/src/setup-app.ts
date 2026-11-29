import type { INestApplication } from '@nestjs/common';
import { DocumentBuilder, type OpenAPIObject, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';

import { requestContextMiddleware } from './common/context/request-context.middleware.js';
import { API_PREFIX, CONTRACTS_VERSION } from './common/contracts/index.js';
import type { Env } from './config/env.schema.js';

export const DOCS_PATH = 'api/docs';

export function buildOpenApiDocument(app: INestApplication, env: Env): OpenAPIObject {
  const config = new DocumentBuilder()
    .setTitle('WorkHub API')
    .setDescription(
      `Multi-tenant company management API. Contracts version ${CONTRACTS_VERSION}. ` +
        'Errors always use { status, code, message, fields? }.',
    )
    .setVersion(env.APP_VERSION)
    .addBearerAuth()
    .addCookieAuth('refresh_token')
    .addGlobalParameters({
      name: 'X-Tenant-Id',
      in: 'header',
      required: false,
      description:
        'Company id. Company users: optional (must match). Platform staff: select a company.',
    })
    .build();
  return SwaggerModule.createDocument(app, config);
}

/** Everything the HTTP app needs, shared by main.ts and the e2e tests. */
export function setupApp(app: INestApplication, env: Env): void {
  app.use(requestContextMiddleware);
  app.use(helmet());
  app.use(cookieParser());
  app.setGlobalPrefix(API_PREFIX.replace(/^\//, ''));
  app.enableCors({
    origin: env.CORS_ORIGINS,
    credentials: true,
    exposedHeaders: ['x-request-id'],
  });
  app.enableShutdownHooks();
  if (env.NODE_ENV !== 'production') {
    SwaggerModule.setup(DOCS_PATH, app, () => buildOpenApiDocument(app, env), {
      jsonDocumentUrl: `${DOCS_PATH}-json`,
    });
  }
}
