/**
 * Tenant isolation rules for Prisma queries (pure functions, unit tested).
 * Every model listed here is filtered to the current tenant when a request has one.
 * Add every new business model here: `tenantId` is mandatory on business tables.
 */
export const TENANT_SCOPED_MODELS: Readonly<Record<string, string>> = {
  Company: 'id', // the tenant itself
  CompanyModule: 'tenantId',
  User: 'tenantId',
  Role: 'tenantId',
  AuditLog: 'tenantId',
};

const WHERE_OPERATIONS = new Set([
  'findUnique',
  'findUniqueOrThrow',
  'findFirst',
  'findFirstOrThrow',
  'findMany',
  'count',
  'aggregate',
  'groupBy',
  'update',
  'updateMany',
  'updateManyAndReturn',
  'delete',
  'deleteMany',
  'upsert',
]);

export class TenantViolationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'TenantViolationError';
  }
}

type Args = Record<string, unknown>;

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function stampData(model: string, field: string, data: unknown, tenantId: string): unknown {
  if (!isRecord(data)) return data;
  if (model === 'Company') {
    throw new TenantViolationError('Companies can only be created in platform scope.');
  }
  const given = data[field];
  if (given !== undefined && given !== tenantId) {
    throw new TenantViolationError(`Cannot write ${model} for another tenant.`);
  }
  return { ...data, [field]: tenantId };
}

/**
 * Return `args` rewritten so the query can only see/touch rows of `tenantId`.
 * - where-based operations: `where.<field> = tenantId` (overrides anything the caller passed)
 * - creates: stamp `<field> = tenantId`; reject an explicit different tenant
 */
export function scopeArgs(
  model: string,
  operation: string,
  args: Args | undefined,
  tenantId: string,
): Args {
  const field = TENANT_SCOPED_MODELS[model];
  const next: Args = { ...(args ?? {}) };
  if (!field) return next;

  if (WHERE_OPERATIONS.has(operation)) {
    next.where = { ...(isRecord(next.where) ? next.where : {}), [field]: tenantId };
  }
  if (operation === 'create') {
    next.data = stampData(model, field, next.data, tenantId);
  }
  if (operation === 'createMany' || operation === 'createManyAndReturn') {
    const data = next.data;
    next.data = Array.isArray(data)
      ? data.map((row) => stampData(model, field, row, tenantId))
      : stampData(model, field, data, tenantId);
  }
  if (operation === 'upsert') {
    next.create = stampData(model, field, next.create, tenantId);
  }
  if (
    (operation === 'update' || operation === 'updateMany' || operation === 'upsert') &&
    isRecord(next.data)
  ) {
    const moved = next.data[field];
    if (moved !== undefined && moved !== tenantId) {
      throw new TenantViolationError(`Cannot move ${model} to another tenant.`);
    }
  }
  return next;
}
