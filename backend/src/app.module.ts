import { type DynamicModule, Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';

import { AllExceptionsFilter } from './common/filters/all-exceptions.filter.js';
import { AuthGuard } from './common/guards/auth.guard.js';
import { ModuleGuard } from './common/guards/module.guard.js';
import { PermissionGuard } from './common/guards/permission.guard.js';
import { TenantGuard } from './common/guards/tenant.guard.js';
import { ConfigModule } from './config/config.module.js';
import type { Env } from './config/env.schema.js';
import { DatabaseModule } from './database/database.module.js';
import { JobsModule } from './jobs/jobs.module.js';
import { BUSINESS_MODULES, CORE_MODULES } from './modules/index.js';
import { RealtimeModule } from './realtime/realtime.module.js';

export interface AppModuleOptions {
  /**
   * Start background infrastructure (BullMQ queues, Socket.IO gateway). Off for tests and the
   * OpenAPI export, which must not need Redis.
   */
  infrastructure?: boolean;
}

@Module({})
export class AppModule {
  static register(env: Env, options: AppModuleOptions = {}): DynamicModule {
    const infrastructure = options.infrastructure ?? true;
    return {
      module: AppModule,
      imports: [
        ConfigModule.forRoot(env),
        JwtModule.register({
          global: true,
          secret: env.JWT_ACCESS_SECRET,
          signOptions: { expiresIn: env.JWT_ACCESS_TTL as `${number}m` },
          verifyOptions: { algorithms: ['HS256'] },
        }),
        DatabaseModule,
        ...(infrastructure ? [JobsModule, RealtimeModule] : []),
        ...CORE_MODULES,
        ...BUSINESS_MODULES,
      ],
      providers: [
        // Guard chain, in this exact order: Auth -> Tenant -> Module -> Permission.
        { provide: APP_GUARD, useClass: AuthGuard },
        { provide: APP_GUARD, useClass: TenantGuard },
        { provide: APP_GUARD, useClass: ModuleGuard },
        { provide: APP_GUARD, useClass: PermissionGuard },
        { provide: APP_FILTER, useClass: AllExceptionsFilter },
      ],
    };
  }
}
