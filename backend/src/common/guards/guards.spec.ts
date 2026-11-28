import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';

import type { AuthenticatedRequest } from '../auth/auth-user.js';
import { RequestContext, type RequestContextStore } from '../context/request-context.js';
import type { ModuleKey } from '../contracts/index.js';
import { Public, RequireModule, RequirePermissions } from '../decorators/index.js';
import { AppException } from '../errors/app.exception.js';
import { AuthGuard } from './auth.guard.js';
import { ModuleGuard } from './module.guard.js';
import { PermissionGuard } from './permission.guard.js';
import { TenantGuard } from './tenant.guard.js';

const SECRET = 'test-access-secret-0123456789abcdef';
const jwt = new JwtService({ secret: SECRET, verifyOptions: { algorithms: ['HS256'] } });
const reflector = new Reflector();

class Handlers {
  @Public() open() {}
  plain() {}
  @RequireModule('payroll') @RequirePermissions('payroll:run') runPayroll() {}
  @RequireModule('core') coreThing() {}
}

function ctx(
  req: Partial<AuthenticatedRequest>,
  handler: keyof Handlers = 'plain',
): ExecutionContext {
  const request = { headers: {}, ...req };
  return {
    getType: () => 'http',
    getHandler: () => Handlers.prototype[handler],
    getClass: () => Handlers,
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
}

async function expectAppError(p: Promise<unknown> | (() => unknown), status: number, code: string) {
  try {
    await (typeof p === 'function' ? p() : p);
    expect.unreachable('expected an AppException');
  } catch (e) {
    expect(e).toBeInstanceOf(AppException);
    expect((e as AppException).toDto()).toMatchObject({ status, code });
  }
}

function withContext<T>(fn: (store: RequestContextStore) => T): T {
  const store: RequestContextStore = {
    requestId: 'req-1',
    tenantId: null,
    userId: null,
    role: null,
  };
  return RequestContext.run(store, () => fn(store));
}

const token = (claims: object, opts: { expiresIn?: number; secret?: string } = {}) =>
  jwt.sign(
    { typ: 'access', ...claims },
    { secret: opts.secret ?? SECRET, expiresIn: opts.expiresIn ?? 900 },
  );

describe('AuthGuard', () => {
  const guard = new AuthGuard(reflector, jwt);

  it('lets @Public() routes through without a token', async () => {
    await expect(guard.canActivate(ctx({}, 'open'))).resolves.toBe(true);
  });

  it('rejects a missing token', async () => {
    await expectAppError(guard.canActivate(ctx({})), 401, 'UNAUTHORIZED');
  });

  it('rejects a token signed with another secret, and an expired one', async () => {
    const bad = token(
      { sub: 'u1', role: 'EMPLOYEE', tid: 't1', perms: [] },
      { secret: 'x'.repeat(40) },
    );
    await expectAppError(
      guard.canActivate(ctx({ headers: { authorization: `Bearer ${bad}` } })),
      401,
      'TOKEN_INVALID',
    );
    const expired = token(
      { sub: 'u1', role: 'EMPLOYEE', tid: 't1', perms: [] },
      { expiresIn: -10 },
    );
    await expectAppError(
      guard.canActivate(ctx({ headers: { authorization: `Bearer ${expired}` } })),
      401,
      'TOKEN_EXPIRED',
    );
  });

  it('rejects a refresh-type token or unknown role', async () => {
    const refresh = jwt.sign({ typ: 'refresh', sub: 'u1', role: 'EMPLOYEE' });
    await expectAppError(
      guard.canActivate(ctx({ headers: { authorization: `Bearer ${refresh}` } })),
      401,
      'TOKEN_INVALID',
    );
    const weird = token({ sub: 'u1', role: 'GOD', tid: null, perms: [] });
    await expectAppError(
      guard.canActivate(ctx({ headers: { authorization: `Bearer ${weird}` } })),
      401,
      'TOKEN_INVALID',
    );
  });

  it('attaches the user and fills the request context', async () => {
    await withContext(async (store) => {
      const c = ctx({
        headers: {
          authorization: `Bearer ${token({ sub: 'u1', role: 'HR_MANAGER', tid: 't1', perms: ['hr:read'] })}`,
        },
      });
      await expect(guard.canActivate(c)).resolves.toBe(true);
      const req = c.switchToHttp().getRequest<AuthenticatedRequest>();
      expect(req.user).toEqual({
        id: 'u1',
        role: 'HR_MANAGER',
        tenantId: 't1',
        permissions: ['hr:read'],
      });
      expect(store).toMatchObject({ userId: 'u1', role: 'HR_MANAGER' });
    });
  });
});

describe('TenantGuard', () => {
  const guard = new TenantGuard(reflector);
  const companyUser = {
    id: 'u1',
    role: 'COMPANY_ADMIN' as const,
    tenantId: 'acme',
    permissions: [],
  };
  const superAdmin = { id: 'u0', role: 'SUPER_ADMIN' as const, tenantId: null, permissions: [] };

  it('pins company users to their own tenant', () => {
    withContext((store) => {
      const c = ctx({ user: companyUser });
      expect(guard.canActivate(c)).toBe(true);
      expect(c.switchToHttp().getRequest<AuthenticatedRequest>().tenantId).toBe('acme');
      expect(store.tenantId).toBe('acme');
    });
  });

  it('rejects X-Tenant-Id pointing at another company', async () => {
    await expectAppError(
      () => guard.canActivate(ctx({ user: companyUser, headers: { 'x-tenant-id': 'beta' } })),
      403,
      'TENANT_MISMATCH',
    );
  });

  it('rejects a company role without a tenant', async () => {
    await expectAppError(
      () => guard.canActivate(ctx({ user: { ...companyUser, tenantId: null } })),
      403,
      'TENANT_REQUIRED',
    );
  });

  it('platform staff: platform scope by default, a company via X-Tenant-Id', () => {
    const a = ctx({ user: superAdmin });
    expect(guard.canActivate(a)).toBe(true);
    expect(a.switchToHttp().getRequest<AuthenticatedRequest>().tenantId).toBeNull();
    const b = ctx({ user: superAdmin, headers: { 'x-tenant-id': 'beta' } });
    guard.canActivate(b);
    expect(b.switchToHttp().getRequest<AuthenticatedRequest>().tenantId).toBe('beta');
  });
});

describe('ModuleGuard', () => {
  const reader = (modules: ModuleKey[]) => ({ getEnabledModules: () => Promise.resolve(modules) });

  it('passes routes without @RequireModule and core routes', async () => {
    const guard = new ModuleGuard(reflector, reader([]));
    await expect(guard.canActivate(ctx({ tenantId: 'acme' }))).resolves.toBe(true);
    await expect(guard.canActivate(ctx({ tenantId: 'acme' }, 'coreThing'))).resolves.toBe(true);
  });

  it('blocks a disabled module', async () => {
    const guard = new ModuleGuard(reflector, reader(['core', 'team']));
    await expectAppError(
      guard.canActivate(ctx({ tenantId: 'acme' }, 'runPayroll')),
      403,
      'MODULE_NOT_ENABLED',
    );
  });

  it('blocks an enabled module whose dependency is off (payroll needs attendance)', async () => {
    const guard = new ModuleGuard(reflector, reader(['core', 'team', 'payroll']));
    await expect(guard.canActivate(ctx({ tenantId: 'acme' }, 'runPayroll'))).rejects.toThrow(
      /attendance/,
    );
  });

  it('allows a module with all its dependencies', async () => {
    const guard = new ModuleGuard(reflector, reader(['core', 'team', 'attendance', 'payroll']));
    await expect(guard.canActivate(ctx({ tenantId: 'acme' }, 'runPayroll'))).resolves.toBe(true);
  });

  it('needs a tenant for module routes', async () => {
    const guard = new ModuleGuard(reflector, reader(['payroll']));
    await expectAppError(
      guard.canActivate(ctx({ tenantId: null }, 'runPayroll')),
      403,
      'TENANT_REQUIRED',
    );
  });
});

describe('PermissionGuard', () => {
  const guard = new PermissionGuard(reflector);
  const user = (permissions: string[]) => ({
    id: 'u',
    role: 'ACCOUNTANT' as const,
    tenantId: 't',
    permissions,
  });

  it('requires every listed permission', async () => {
    await expectAppError(
      () => guard.canActivate(ctx({ user: user(['payroll:read']) }, 'runPayroll')),
      403,
      'PERMISSION_DENIED',
    );
    expect(guard.canActivate(ctx({ user: user(['payroll:run']) }, 'runPayroll'))).toBe(true);
  });

  it('passes routes without @RequirePermissions', () => {
    expect(guard.canActivate(ctx({ user: user([]) }))).toBe(true);
  });
});
