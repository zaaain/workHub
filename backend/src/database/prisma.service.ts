import { Injectable, Logger, type OnModuleDestroy } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';

import { RequestContext } from '../common/context/request-context.js';
import { AppConfig } from '../config/app-config.js';
import { Prisma, PrismaClient } from '../generated/prisma/client.js';
import { buildAuditEntry } from './audit.js';
import { scopeArgs } from './tenant-scope.js';

function createClients(databaseUrl: string, logger: Logger) {
  const unscoped = new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl }) });

  // Tenant middleware: every query on a tenant-scoped model is limited to the request's tenant.
  const tenantExtension = Prisma.defineExtension({
    name: 'tenant-scope',
    query: {
      $allModels: {
        $allOperations({ model, operation, args, query }) {
          const tenantId = RequestContext.get()?.tenantId;
          if (!tenantId) return query(args);
          return query(scopeArgs(model, operation, args, tenantId));
        },
      },
    },
  });

  // Audit: every create/update/delete writes an AuditLog row (through the unscoped client).
  const auditExtension = Prisma.defineExtension({
    name: 'audit-log',
    query: {
      $allModels: {
        async $allOperations({ model, operation, args, query }) {
          const result: unknown = await query(args);
          const entry = buildAuditEntry({
            model,
            operation,
            args,
            result,
            ctx: RequestContext.get(),
          });
          if (entry) {
            try {
              await unscoped.auditLog.create({
                data: { ...entry, changes: entry.changes as Prisma.InputJsonValue },
              });
            } catch (error) {
              // TODO(phase 2): write in the same transaction (or an outbox) so audit can't be lost.
              logger.error({ msg: 'Failed to write audit log', action: entry.action, error });
              throw error;
            }
          }
          return result;
        },
      },
    },
  });

  const scoped = unscoped.$extends(tenantExtension).$extends(auditExtension);
  return { unscoped, scoped };
}

export type ScopedPrismaClient = ReturnType<typeof createClients>['scoped'];

/**
 * Database access.
 * - `db`: use this everywhere. Tenant-filtered and audited.
 * - `unscoped`: system tasks only (audit writes, guards, platform jobs). Bypasses tenant filtering.
 * Connects lazily on first query, so the API boots (and /health reports) even if Postgres is down.
 */
@Injectable()
export class PrismaService implements OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);
  readonly db: ScopedPrismaClient;
  readonly unscoped: PrismaClient;

  constructor(config: AppConfig) {
    const { unscoped, scoped } = createClients(config.env.DATABASE_URL, this.logger);
    this.unscoped = unscoped;
    this.db = scoped;
  }

  async ping(): Promise<void> {
    await this.unscoped.$queryRaw`SELECT 1`;
  }

  async onModuleDestroy(): Promise<void> {
    await this.unscoped.$disconnect();
  }
}
