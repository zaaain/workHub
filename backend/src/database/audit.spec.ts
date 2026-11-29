import { buildAuditEntry, redact } from './audit.js';

const ctx = {
  tenantId: 'acme',
  userId: 'u1',
  requestId: 'req-1',
  ip: '10.0.0.1',
  userAgent: 'vitest',
};

describe('audit entries', () => {
  it('records creates with actor, tenant, entity id and redacted data', () => {
    const entry = buildAuditEntry({
      model: 'User',
      operation: 'create',
      args: { data: { email: 'a@acme.test', passwordHash: 'x' } },
      result: { id: 'user-1', tenantId: 'acme' },
      ctx,
    });
    expect(entry).toEqual({
      tenantId: 'acme',
      actorId: 'u1',
      action: 'User.create',
      entity: 'User',
      entityId: 'user-1',
      changes: { data: { email: 'a@acme.test', passwordHash: '[REDACTED]' } },
      ip: '10.0.0.1',
      userAgent: 'vitest',
      requestId: 'req-1',
    });
  });

  it('records updates, deletes and bulk operations', () => {
    expect(
      buildAuditEntry({
        model: 'Role',
        operation: 'update',
        args: { where: { id: 'r1' }, data: { name: 'Lead' } },
        result: { id: 'r1' },
        ctx,
      })?.changes,
    ).toEqual({
      data: { name: 'Lead' },
      where: { id: 'r1' },
    });
    expect(
      buildAuditEntry({
        model: 'Role',
        operation: 'delete',
        args: { where: { id: 'r1' } },
        result: { id: 'r1' },
        ctx,
      })?.changes,
    ).toEqual({ where: { id: 'r1' } });
    expect(
      buildAuditEntry({
        model: 'User',
        operation: 'updateMany',
        args: { where: {}, data: { status: 'disabled' } },
        result: { count: 3 },
        ctx,
      })?.changes,
    ).toMatchObject({ count: 3 });
  });

  it('skips reads and the AuditLog table itself', () => {
    expect(
      buildAuditEntry({ model: 'User', operation: 'findMany', args: {}, result: [], ctx }),
    ).toBeNull();
    expect(
      buildAuditEntry({ model: 'AuditLog', operation: 'create', args: {}, result: {}, ctx }),
    ).toBeNull();
  });

  it('uses the company id as tenant for platform-scope company changes', () => {
    const entry = buildAuditEntry({
      model: 'Company',
      operation: 'create',
      args: { data: { name: 'Acme' } },
      result: { id: 'acme' },
      ctx: { tenantId: null, userId: 'admin' },
    });
    expect(entry).toMatchObject({ tenantId: 'acme', actorId: 'admin' });
  });

  it('redacts secrets at any depth', () => {
    expect(redact({ a: { refreshToken: 't', ok: 1 }, list: [{ password: 'p' }] })).toEqual({
      a: { refreshToken: '[REDACTED]', ok: 1 },
      list: [{ password: '[REDACTED]' }],
    });
  });
});
