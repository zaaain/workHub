import { type CanActivate, type ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';

import type { AuthenticatedRequest } from '../auth/auth-user.js';
import { RequestContext } from '../context/request-context.js';
import { API_HEADERS, PLATFORM_ROLES, type Role } from '../contracts/index.js';
import { AppException } from '../errors/app.exception.js';
import { isPublic } from './auth.guard.js';

const TENANT_HEADER = API_HEADERS.tenantId.toLowerCase();

/**
 * 2/4: decides which company (tenant) the request acts on.
 * - Company users: always their own company. A different `X-Tenant-Id` is rejected.
 * - Platform staff (SUPER_ADMIN, SUPPORT): platform scope, or a company chosen via `X-Tenant-Id`.
 * The result goes to `request.tenantId` and the RequestContext (used by the Prisma tenant filter).
 */
@Injectable()
export class TenantGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    if (context.getType() !== 'http' || isPublic(this.reflector, context)) return true;
    const req = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const user = req.user;
    if (!user) throw AppException.unauthorized();

    const raw = req.headers[TENANT_HEADER];
    const requested = typeof raw === 'string' && raw.trim() ? raw.trim() : null;
    const isPlatform = (PLATFORM_ROLES as readonly Role[]).includes(user.role);

    let tenantId: string | null;
    if (isPlatform) {
      tenantId = requested;
    } else {
      if (!user.tenantId) {
        throw AppException.forbidden('Your account is not linked to a company.', 'TENANT_REQUIRED');
      }
      if (requested && requested !== user.tenantId) {
        throw AppException.forbidden('You cannot access another company.', 'TENANT_MISMATCH');
      }
      tenantId = user.tenantId;
    }

    req.tenantId = tenantId;
    RequestContext.set({ tenantId });
    return true;
  }
}
