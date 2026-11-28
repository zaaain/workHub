import { isRole, type Permission, type Role } from '../contracts/index.js';

/** Claims inside the 15-minute access JWT (signed with JWT_ACCESS_SECRET). */
export interface AccessTokenClaims {
  sub: string;
  role: Role;
  /** tenantId (company id); null for platform staff. */
  tid: string | null;
  perms: Permission[];
  typ: 'access';
}

/** The authenticated caller, attached to `request.user` by AuthGuard. */
export interface AuthUser {
  id: string;
  role: Role;
  tenantId: string | null;
  permissions: Permission[];
}

/** Express request after the guard chain ran. */
export interface AuthenticatedRequest {
  user?: AuthUser;
  /** Resolved by TenantGuard: the company this request acts on (null = platform scope). */
  tenantId?: string | null;
  headers: Record<string, string | string[] | undefined>;
}

/** Validate a decoded (signature-checked) JWT payload. Returns null if it isn't an access token. */
export function parseAccessClaims(payload: unknown): AccessTokenClaims | null {
  if (typeof payload !== 'object' || payload === null) return null;
  const p = payload as Record<string, unknown>;
  if (p.typ !== 'access' || typeof p.sub !== 'string' || !isRole(p.role)) return null;
  const tid = typeof p.tid === 'string' ? p.tid : null;
  const perms = Array.isArray(p.perms)
    ? p.perms.filter((x): x is string => typeof x === 'string')
    : [];
  return { sub: p.sub, role: p.role, tid, perms, typ: 'access' };
}
