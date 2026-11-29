import { type CanActivate, type ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';

import type { AuthenticatedRequest } from '../auth/auth-user.js';
import type { Permission } from '../contracts/index.js';
import { REQUIRED_PERMISSIONS_KEY } from '../decorators/index.js';
import { AppException } from '../errors/app.exception.js';
import { isPublic } from './auth.guard.js';

/** 4/4: `@RequirePermissions(...)` — the caller must hold every listed permission. */
@Injectable()
export class PermissionGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    if (context.getType() !== 'http' || isPublic(this.reflector, context)) return true;
    const required = this.reflector.getAllAndOverride<Permission[] | undefined>(
      REQUIRED_PERMISSIONS_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (!required?.length) return true;
    const { user } = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const held = user?.permissions ?? [];
    const missing = required.filter((p) => !held.includes(p));
    if (missing.length) {
      throw AppException.forbidden(
        `Missing permission: ${missing.join(', ')}.`,
        'PERMISSION_DENIED',
      );
    }
    return true;
  }
}
