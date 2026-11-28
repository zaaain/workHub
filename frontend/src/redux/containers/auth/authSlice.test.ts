import { sessionExpired, tokenRefreshed } from '@/redux/api/session';
import { tenantReducer } from '@/redux/containers/tenant/tenantSlice';
import type { LoginResponseDto } from '@/types/contracts';

import {
  authReducer,
  bootstrapFailed,
  checking,
  initialAuthState,
  loggedOut,
  sessionStarted,
} from './authSlice';

const session: LoginResponseDto = {
  accessToken: 'token-1',
  user: { id: 'u1', name: 'Ayesha Khan', email: 'admin@acme.test' },
  role: 'COMPANY_ADMIN',
  permissions: ['users:read', 'users:write'],
  company: {
    id: 'c1',
    name: 'Acme',
    slug: 'acme',
    branding: { logoUrl: '/logo.svg', primaryColor: '#0ea5e9' },
    enabledModules: ['team', 'hr'],
  },
};

describe('authSlice', () => {
  it('starts in checking state with no token', () => {
    const state = authReducer(undefined, { type: '@@init' });
    expect(state.status).toBe('checking');
    expect(state.accessToken).toBeNull();
  });

  it('sessionStarted stores token, user, role and permissions', () => {
    const state = authReducer(initialAuthState, sessionStarted(session));
    expect(state).toMatchObject({
      status: 'authenticated',
      accessToken: 'token-1',
      role: 'COMPANY_ADMIN',
      permissions: ['users:read', 'users:write'],
      user: { id: 'u1' },
      reason: null,
    });
  });

  it('tokenRefreshed swaps only the access token', () => {
    const authed = authReducer(initialAuthState, sessionStarted(session));
    const state = authReducer(authed, tokenRefreshed({ accessToken: 'token-2' }));
    expect(state.accessToken).toBe('token-2');
    expect(state.user).toEqual(authed.user);
  });

  it('loggedOut clears everything', () => {
    const authed = authReducer(initialAuthState, sessionStarted(session));
    const state = authReducer(authed, loggedOut());
    expect(state).toEqual({ ...initialAuthState, status: 'unauthenticated', reason: 'logout' });
  });

  it('sessionExpired clears and records the reason', () => {
    const authed = authReducer(initialAuthState, sessionStarted(session));
    const state = authReducer(authed, sessionExpired());
    expect(state.status).toBe('unauthenticated');
    expect(state.accessToken).toBeNull();
    expect(state.reason).toBe('expired');
  });

  it('bootstrapFailed / checking transitions', () => {
    const failed = authReducer(initialAuthState, bootstrapFailed());
    expect(failed.status).toBe('unauthenticated');
    expect(authReducer(failed, checking()).status).toBe('checking');
  });

  it('never persists the token to web storage', () => {
    authReducer(initialAuthState, sessionStarted(session));
    const dump = (s: Storage) =>
      Array.from({ length: s.length }, (_, i) => s.getItem(s.key(i) ?? '') ?? '').join('|');
    expect(dump(localStorage)).not.toContain('token-1');
    expect(dump(sessionStorage)).not.toContain('token-1');
  });
});

describe('tenantSlice', () => {
  it('splits company, branding and modules on sessionStarted and clears on logout', () => {
    const state = tenantReducer(undefined, sessionStarted(session));
    expect(state.company).toEqual({ id: 'c1', name: 'Acme', slug: 'acme' });
    expect(state.branding?.primaryColor).toBe('#0ea5e9');
    expect(state.enabledModules).toEqual(['team', 'hr']);
    expect(tenantReducer(state, loggedOut()).company).toBeNull();
  });

  it('has no company for platform roles', () => {
    const { company: _c, ...platform } = session;
    const state = tenantReducer(undefined, sessionStarted({ ...platform, role: 'SUPER_ADMIN' }));
    expect(state.company).toBeNull();
    expect(state.enabledModules).toEqual([]);
  });
});
