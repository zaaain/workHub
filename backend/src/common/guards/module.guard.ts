import { type CanActivate, type ExecutionContext, Inject, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';

import type { AuthenticatedRequest } from '../auth/auth-user.js';
import { isModuleActive, missingModuleDependencies, type ModuleKey } from '../contracts/index.js';
import { REQUIRED_MODULE_KEY } from '../decorators/index.js';
import { AppException } from '../errors/app.exception.js';
import { isPublic } from './auth.guard.js';
import { MODULE_ACCESS_READER, type ModuleAccessReader } from './module-access.js';

/**
 * 3/4: if the route has `@RequireModule(key)`, the company must have that module AND its
 * dependencies enabled (payroll needs team + attendance). 403 `MODULE_NOT_ENABLED` otherwise,
 * which the frontend shows as its Upgrade page.
 */
@Injectable()
export class ModuleGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @Inject(MODULE_ACCESS_READER) private readonly modules: ModuleAccessReader,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (context.getType() !== 'http' || isPublic(this.reflector, context)) return true;
    const required = this.reflector.getAllAndOverride<ModuleKey | undefined>(REQUIRED_MODULE_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!required || required === 'core') return true;

    const { tenantId } = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (!tenantId) {
      throw AppException.forbidden('Choose a company for this request.', 'TENANT_REQUIRED');
    }
    const enabled = await this.modules.getEnabledModules(tenantId);
    if (!isModuleActive(required, enabled)) {
      const missing = missingModuleDependencies(required, enabled);
      throw new AppException(
        403,
        'MODULE_NOT_ENABLED',
        missing.length && enabled.includes(required)
          ? `The ${required} module also needs: ${missing.join(', ')}.`
          : `The ${required} module is not enabled for this company.`,
      );
    }
    return true;
  }
}
