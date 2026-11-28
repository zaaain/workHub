/**
 * Integration test against a real Postgres (docker compose locally, a service container in CI).
 * Proves the tenant filter and the audit trail work through Prisma, not just as pure functions.
 * Skipped when DATABASE_URL isn't set or the database is unreachable.
 */
import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';

import { Logger } from '@nestjs/common';

import { RequestContext, type RequestContextStore } from '../src/common/context/request-context.js';
import { AppConfig } from '../src/config/app-config.js';
import { PrismaService } from '../src/database/prisma.service.js';
import { TenantViolationError } from '../src/database/tenant-scope.js';
import { testEnv } from './test-app.js';

if (!process.env.DATABASE_URL && existsSync('.env')) process.loadEnvFile('.env');
const databaseUrl = process.env.DATABASE_URL;

let prisma: PrismaService | undefined;
let reachable = false;
if (databaseUrl) {
  prisma = new PrismaService(new AppConfig({ ...testEnv, DATABASE_URL: databaseUrl }));
  reachable = await prisma.ping().then(
    () => true,
    (e: unknown) => {
      Logger.warn(`Database not reachable, skipping integration tests: ${String(e)}`);
      return false;
    },
  );
}

// Prisma queries are lazy: they run when awaited. Await INSIDE the context, or the query runs
// outside it (unscoped). Real request handlers always do, because the whole request runs in it.
const as = <T>(tenantId: string | null, fn: () => Promise<T>): Promise<T> =>
  RequestContext.run(
    {
      requestId: `it-${randomUUID()}`,
      tenantId,
      userId: 'it-actor',
      role: null,
    } satisfies RequestContextStore,
    async () => await fn(),
  );

describe.skipIf(!reachable)('database: tenant isolation + audit (Postgres)', () => {
  const db = () => {
    if (!prisma) throw new Error('no prisma');
    return prisma;
  };
  const suffix = randomUUID().slice(0, 8);
  let acmeId = '';
  let betaId = '';
  let roleId = '';

  beforeAll(async () => {
    // Platform scope (no tenant): create two companies and a system role.
    await as(null, async () => {
      acmeId = (await db().db.company.create({ data: { name: 'Acme IT', slug: `acme-${suffix}` } }))
        .id;
      betaId = (await db().db.company.create({ data: { name: 'Beta IT', slug: `beta-${suffix}` } }))
        .id;
      roleId = (
        await db().unscoped.role.create({
          data: { key: 'EMPLOYEE', name: 'Employee', isSystem: true },
        })
      ).id;
    });
  });

  afterAll(async () => {
    await db().unscoped.auditLog.deleteMany({ where: { tenantId: { in: [acmeId, betaId] } } });
    await db().unscoped.company.deleteMany({ where: { id: { in: [acmeId, betaId] } } });
    await db().unscoped.role.deleteMany({ where: { id: roleId } });
    await db().onModuleDestroy();
  });

  it('stamps tenantId on create and only shows the current tenant its own rows', async () => {
    const mk = (email: string) => ({ email, name: 'X', passwordHash: 'h', roleId });
    await as(acmeId, () => db().db.user.create({ data: mk(`a-${suffix}@it.test`) }));
    await as(betaId, () => db().db.user.create({ data: mk(`b-${suffix}@it.test`) }));

    const acmeSees = await as(acmeId, () =>
      db().db.user.findMany({ select: { email: true, tenantId: true } }),
    );
    expect(acmeSees).toEqual([{ email: `a-${suffix}@it.test`, tenantId: acmeId }]);
    const companies = await as(acmeId, () => db().db.company.findMany({ select: { id: true } }));
    expect(companies).toEqual([{ id: acmeId }]);
  });

  it('cannot read, update or write another tenant’s rows', async () => {
    const betaUser = await db().unscoped.user.findUniqueOrThrow({
      where: { email: `b-${suffix}@it.test` },
    });
    expect(
      await as(acmeId, () => db().db.user.findUnique({ where: { id: betaUser.id } })),
    ).toBeNull();
    const updated = await as(acmeId, () =>
      db().db.user.updateMany({ where: { id: betaUser.id }, data: { name: 'hacked' } }),
    );
    expect(updated.count).toBe(0);
    await expect(
      as(acmeId, () =>
        db().db.user.create({
          data: {
            email: `x-${suffix}@it.test`,
            name: 'X',
            passwordHash: 'h',
            roleId,
            tenantId: betaId,
          },
        }),
      ),
    ).rejects.toBeInstanceOf(TenantViolationError);
  });

  it('writes an audit log for every create/update/delete, with actor and redacted secrets', async () => {
    await as(acmeId, async () => {
      const u = await db().db.user.create({
        data: { email: `c-${suffix}@it.test`, name: 'C', passwordHash: 'secret', roleId },
      });
      await db().db.user.update({ where: { id: u.id }, data: { name: 'C2' } });
      await db().db.user.delete({ where: { id: u.id } });
    });
    const logs = await db().unscoped.auditLog.findMany({
      where: { tenantId: acmeId, entity: 'User' },
      orderBy: { createdAt: 'asc' },
    });
    const actions = logs.map((l) => l.action);
    expect(actions).toEqual(expect.arrayContaining(['User.create', 'User.update', 'User.delete']));
    expect(logs.every((l) => l.actorId === 'it-actor' && l.requestId?.startsWith('it-'))).toBe(
      true,
    );
    expect(JSON.stringify(logs.map((l) => l.changes))).not.toContain('"secret"');
    expect(JSON.stringify(logs.map((l) => l.changes))).toContain('[REDACTED]');
  });
});
