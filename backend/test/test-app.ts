import { Body, Controller, Get, Module, Post, type INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { z } from 'zod';

import { AppModule } from '../src/app.module.js';
import type { AccessTokenClaims } from '../src/common/auth/auth-user.js';
import { RequestContext } from '../src/common/context/request-context.js';
import type { ModuleKey } from '../src/common/contracts/index.js';
import { RequireModule, RequirePermissions, TenantId } from '../src/common/decorators/index.js';
import { MODULE_ACCESS_READER } from '../src/common/guards/module-access.js';
import { ZodValidationPipe } from '../src/common/pipes/zod-validation.pipe.js';
import { parseEnv } from '../src/config/env.schema.js';
import { PrismaService } from '../src/database/prisma.service.js';
import { RedisService } from '../src/database/redis.service.js';
import { setupApp } from '../src/setup-app.js';

export const testEnv = parseEnv({
  NODE_ENV: 'test',
  DATABASE_URL: 'postgresql://test:test@localhost:5432/test',
  REDIS_URL: 'redis://localhost:6379',
  JWT_ACCESS_SECRET: 'e2e-access-secret-0123456789abcdefghij',
  JWT_REFRESH_SECRET: 'e2e-refresh-secret-0123456789abcdefghi',
  CORS_ORIGINS: 'http://localhost:5173',
  SMTP_HOST: 'localhost',
  APP_VERSION: '9.9.9-test',
});

/** Test-only routes to exercise the full guard chain. */
@Controller('probe')
@RequireModule('payroll')
class ProbeController {
  @Get('payroll')
  @RequirePermissions('payroll:run')
  payroll(@TenantId() tenantId: string | null) {
    return { tenantId, contextTenant: RequestContext.get()?.tenantId ?? null };
  }

  @Post('validate')
  @RequirePermissions('payroll:read')
  validate(
    @Body(new ZodValidationPipe(z.object({ month: z.string().regex(/^\d{4}-\d{2}$/) })))
    body: {
      month: string;
    },
  ) {
    return body;
  }
}

@Module({ controllers: [ProbeController] })
class ProbeModule {}

export interface Fakes {
  dbUp: boolean;
  redisUp: boolean;
  modules: Record<string, ModuleKey[]>;
}

export async function createTestApp(
  fakes: Fakes,
): Promise<{ app: INestApplication; sign: (c: Partial<AccessTokenClaims>) => string }> {
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule.register(testEnv, { infrastructure: false }), ProbeModule],
  })
    .overrideProvider(PrismaService)
    .useValue({
      ping: () => (fakes.dbUp ? Promise.resolve() : Promise.reject(new Error('db down'))),
    })
    .overrideProvider(RedisService)
    .useValue({
      ping: () => (fakes.redisUp ? Promise.resolve() : Promise.reject(new Error('redis down'))),
    })
    .overrideProvider(MODULE_ACCESS_READER)
    .useValue({
      getEnabledModules: (tenantId: string) => Promise.resolve(fakes.modules[tenantId] ?? ['core']),
    })
    .compile();

  const app = moduleRef.createNestApplication();
  setupApp(app, testEnv);
  await app.init();
  const jwt = app.get(JwtService);
  const sign = (claims: Partial<AccessTokenClaims>) =>
    jwt.sign({
      typ: 'access',
      sub: 'u1',
      role: 'COMPANY_ADMIN',
      tid: 'acme',
      perms: [],
      ...claims,
    });
  return { app, sign };
}
