/**
 * Audit trail rules (pure functions, unit tested): every create/update/delete on any model except
 * AuditLog itself produces one AuditLog entry. Sensitive values are redacted.
 */
export const AUDITED_OPERATIONS = new Set([
  'create',
  'createMany',
  'createManyAndReturn',
  'update',
  'updateMany',
  'updateManyAndReturn',
  'upsert',
  'delete',
  'deleteMany',
]);

const SENSITIVE_KEY = /pass(word)?|secret|token|hash/i;

export interface AuditContext {
  tenantId: string | null;
  userId: string | null;
  requestId?: string | undefined;
  ip?: string | undefined;
  userAgent?: string | undefined;
}

export interface AuditEntry {
  tenantId: string | null;
  actorId: string | null;
  action: string;
  entity: string;
  entityId: string | null;
  changes: unknown;
  ip: string | null;
  userAgent: string | null;
  requestId: string | null;
}

export function redact(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(redact);
  if (value instanceof Date) return value.toISOString();
  if (typeof value === 'object' && value !== null) {
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [k, SENSITIVE_KEY.test(k) ? '[REDACTED]' : redact(v)]),
    );
  }
  return value;
}

function pick(obj: unknown, key: string): unknown {
  return typeof obj === 'object' && obj !== null
    ? (obj as Record<string, unknown>)[key]
    : undefined;
}

export function buildAuditEntry(input: {
  model: string;
  operation: string;
  args: unknown;
  result: unknown;
  ctx: AuditContext | undefined;
}): AuditEntry | null {
  const { model, operation, args, result, ctx } = input;
  if (model === 'AuditLog' || !AUDITED_OPERATIONS.has(operation)) return null;

  const resultId = pick(result, 'id');
  const resultTenant = model === 'Company' ? resultId : pick(result, 'tenantId');
  const isDelete = operation === 'delete' || operation === 'deleteMany';
  const changes = isDelete
    ? { where: pick(args, 'where') }
    : operation === 'upsert'
      ? { where: pick(args, 'where'), create: pick(args, 'create'), update: pick(args, 'update') }
      : {
          data: pick(args, 'data'),
          ...(pick(args, 'where') ? { where: pick(args, 'where') } : {}),
        };
  const count = pick(result, 'count');

  return {
    tenantId: ctx?.tenantId ?? (typeof resultTenant === 'string' ? resultTenant : null),
    actorId: ctx?.userId ?? null,
    action: `${model}.${operation}`,
    entity: model,
    entityId: typeof resultId === 'string' ? resultId : null,
    changes: redact(typeof count === 'number' ? { ...changes, count } : changes),
    ip: ctx?.ip ?? null,
    userAgent: ctx?.userAgent ?? null,
    requestId: ctx?.requestId ?? null,
  };
}
