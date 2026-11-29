import { createParamDecorator, type ExecutionContext, SetMetadata } from '@nestjs/common';

import type { AuthenticatedRequest, AuthUser } from '../auth/auth-user.js';
import type { ModuleKey, Permission } from '../contracts/index.js';

export const IS_PUBLIC_KEY = 'workhub:isPublic';
export const REQUIRED_MODULE_KEY = 'workhub:requiredModule';
export const REQUIRED_PERMISSIONS_KEY = 'workhub:requiredPermissions';

/** Skip the whole guard chain (no token needed). Use sparingly: health, login, refresh. */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

/** The company must have this module (and its dependencies) enabled. Class or handler level. */
export const RequireModule = (module: ModuleKey) => SetMetadata(REQUIRED_MODULE_KEY, module);

/** The caller must hold ALL of these permissions, e.g. `@RequirePermissions('payroll:run')`. */
export const RequirePermissions = (...permissions: Permission[]) =>
  SetMetadata(REQUIRED_PERMISSIONS_KEY, permissions);

/** Inject the authenticated user. */
export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthUser | undefined =>
    ctx.switchToHttp().getRequest<AuthenticatedRequest>().user,
);

/** Inject the tenant (company id) resolved by TenantGuard (null = platform scope). */
export const TenantId = createParamDecorator((_data: unknown, ctx: ExecutionContext) => {
  return ctx.switchToHttp().getRequest<AuthenticatedRequest>().tenantId ?? null;
});
