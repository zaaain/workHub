import type { LoginResponseDto, SessionDto } from '@shared/types/contracts';

import { companies } from './companies';
import { ROLE_PERMISSIONS, users, type MockUser } from './users';

export { companies } from './companies';
export { MOCK_PASSWORD, ROLE_PERMISSIONS, users } from './users';

const ACCESS_TTL_MS = 15 * 60 * 1000;
const REFRESH_KEY = 'workhub.mock.refreshSession';

/** Per-user epoch: bumping it invalidates every outstanding access token (dev tool). */
const tokenEpoch = new Map<string, number>();

export function findUserByEmail(email: string): MockUser | undefined {
  return users.find((u) => u.email.toLowerCase() === email.trim().toLowerCase());
}

export function findUserById(id: string): MockUser | undefined {
  return users.find((u) => u.id === id);
}

export function issueAccessToken(user: MockUser): string {
  const epoch = tokenEpoch.get(user.id) ?? 0;
  return `mock.${user.id}.${epoch}.${Date.now() + ACCESS_TTL_MS}`;
}

export function verifyAccessToken(header: string | null): MockUser | null {
  const token = header?.replace(/^Bearer\s+/i, '');
  if (!token) return null;
  const [prefix, userId, epoch, expiresAt] = token.split('.');
  if (prefix !== 'mock' || !userId || epoch === undefined || !expiresAt) return null;
  if (Number(expiresAt) < Date.now()) return null;
  if (Number(epoch) !== (tokenEpoch.get(userId) ?? 0)) return null;
  return findUserById(userId) ?? null;
}

export function expireAccessTokens(userId: string) {
  tokenEpoch.set(userId, (tokenEpoch.get(userId) ?? 0) + 1);
}

/*
 * Refresh "cookie". A real backend sets an httpOnly cookie the JS app cannot read.
 * MSW cannot create httpOnly cookies, so the MOCK layer keeps the session in sessionStorage.
 * Application code never touches this key.
 */
let memoryRefresh: string | null = null;
export const refreshCookie = {
  get(): string | null {
    try {
      return sessionStorage.getItem(REFRESH_KEY);
    } catch {
      return memoryRefresh;
    }
  },
  set(userId: string) {
    memoryRefresh = userId;
    try {
      sessionStorage.setItem(REFRESH_KEY, userId);
    } catch {
      /* node */
    }
  },
  clear() {
    memoryRefresh = null;
    try {
      sessionStorage.removeItem(REFRESH_KEY);
    } catch {
      /* node */
    }
  },
};

export function sessionFor(user: MockUser): SessionDto {
  const company = user.companyId ? companies.find((c) => c.id === user.companyId) : undefined;
  const { password: _pw, role, companyId: _cid, ...publicUser } = user;
  return {
    user: publicUser,
    role,
    permissions: ROLE_PERMISSIONS[role],
    ...(company
      ? {
          company: {
            id: company.id,
            name: company.name,
            slug: company.slug,
            branding: company.branding,
            enabledModules: company.enabledModules,
          },
        }
      : {}),
  };
}

export function loginResponseFor(user: MockUser): LoginResponseDto {
  return { accessToken: issueAccessToken(user), ...sessionFor(user) };
}
