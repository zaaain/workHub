import { scopeArgs, TenantViolationError } from './tenant-scope.js';

describe('tenant scoping', () => {
  it('adds tenantId to reads, updates and deletes', () => {
    for (const op of [
      'findMany',
      'findFirst',
      'findUnique',
      'count',
      'update',
      'updateMany',
      'delete',
      'deleteMany',
    ]) {
      expect(scopeArgs('User', op, { where: { email: 'a@b.c' } }, 'acme')).toEqual({
        where: { email: 'a@b.c', tenantId: 'acme' },
      });
    }
  });

  it('overrides a tenantId the caller tried to pass in where', () => {
    expect(scopeArgs('User', 'findMany', { where: { tenantId: 'beta' } }, 'acme').where).toEqual({
      tenantId: 'acme',
    });
  });

  it('stamps tenantId on create / createMany / upsert', () => {
    expect(scopeArgs('User', 'create', { data: { email: 'x' } }, 'acme').data).toEqual({
      email: 'x',
      tenantId: 'acme',
    });
    expect(
      scopeArgs('User', 'createMany', { data: [{ email: 'x' }, { email: 'y' }] }, 'acme').data,
    ).toEqual([
      { email: 'x', tenantId: 'acme' },
      { email: 'y', tenantId: 'acme' },
    ]);
    const upsert = scopeArgs(
      'CompanyModule',
      'upsert',
      { where: { id: '1' }, create: { module: 'hr' }, update: {} },
      'acme',
    );
    expect(upsert).toMatchObject({
      where: { id: '1', tenantId: 'acme' },
      create: { module: 'hr', tenantId: 'acme' },
    });
  });

  it('rejects writing or moving rows to another tenant', () => {
    expect(() => scopeArgs('User', 'create', { data: { tenantId: 'beta' } }, 'acme')).toThrow(
      TenantViolationError,
    );
    expect(() =>
      scopeArgs('User', 'update', { where: { id: '1' }, data: { tenantId: 'beta' } }, 'acme'),
    ).toThrow(TenantViolationError);
  });

  it('scopes Company by its own id and forbids creating companies inside a tenant', () => {
    expect(scopeArgs('Company', 'findMany', {}, 'acme').where).toEqual({ id: 'acme' });
    expect(() => scopeArgs('Company', 'create', { data: { name: 'x' } }, 'acme')).toThrow(
      TenantViolationError,
    );
  });

  it('leaves global models (Plan, Permission) alone', () => {
    expect(scopeArgs('Plan', 'findMany', { where: { isActive: true } }, 'acme')).toEqual({
      where: { isActive: true },
    });
  });
});
