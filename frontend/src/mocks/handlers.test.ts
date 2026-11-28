import { apiUrl } from '@shared/api/url';
import type { LoginResponseDto } from '@shared/types/contracts';

import { MOCK_PASSWORD, refreshCookie, users } from './db';
import { server } from './node';

beforeAll(() => {
  server.listen({ onUnhandledFrame: 'error' });
});
afterEach(() => {
  server.resetHandlers();
  refreshCookie.clear();
  localStorage.clear();
});
afterAll(() => {
  server.close();
});

const post = (path: string, body: unknown, headers: Record<string, string> = {}) =>
  fetch(apiUrl(path), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
  });

describe('mock auth API', () => {
  it.each(users.map((u) => [u.email, u.role] as const))(
    '%s can log in as %s',
    async (email, role) => {
      const res = await post('/auth/login', { email, password: MOCK_PASSWORD });
      expect(res.status).toBe(200);
      const body = (await res.json()) as LoginResponseDto;
      expect(body.role).toBe(role);
      expect(body.accessToken).toBeTruthy();
      expect(body.permissions.length).toBeGreaterThan(0);
    },
  );

  it('seeds two companies with different brands and modules', async () => {
    const acme = (await (
      await post('/auth/login', { email: 'admin@acme.test', password: MOCK_PASSWORD })
    ).json()) as LoginResponseDto;
    const beta = (await (
      await post('/auth/login', { email: 'admin@beta.test', password: MOCK_PASSWORD })
    ).json()) as LoginResponseDto;
    expect(acme.company?.branding.primaryColor).not.toBe(beta.company?.branding.primaryColor);
    expect(beta.company?.enabledModules.length).toBeLessThan(
      acme.company?.enabledModules.length ?? 0,
    );
  });

  it('returns 401 for wrong credentials and 422 for invalid input', async () => {
    expect((await post('/auth/login', { email: 'admin@acme.test', password: 'nope' })).status).toBe(
      401,
    );
    const res = await post('/auth/login', { email: 'not-an-email', password: '' });
    expect(res.status).toBe(422);
    const body = (await res.json()) as { fields: Record<string, string> };
    expect(Object.keys(body.fields)).toEqual(expect.arrayContaining(['email', 'password']));
  });

  it('refresh works only after login (simulated httpOnly cookie) and /me needs a token', async () => {
    expect((await post('/auth/refresh', {})).status).toBe(401);
    await post('/auth/login', { email: 'employee@acme.test', password: MOCK_PASSWORD });
    const refreshed = (await (await post('/auth/refresh', {})).json()) as { accessToken: string };
    expect((await fetch(apiUrl('/auth/me'))).status).toBe(401);
    const me = await fetch(apiUrl('/auth/me'), {
      headers: { Authorization: `Bearer ${refreshed.accessToken}` },
    });
    expect(me.status).toBe(200);
  });

  it('returns 403 for a company user on a platform endpoint', async () => {
    const { accessToken } = (await (
      await post('/auth/login', { email: 'admin@acme.test', password: MOCK_PASSWORD })
    ).json()) as LoginResponseDto;
    const res = await fetch(apiUrl('/admin/companies'), {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    expect(res.status).toBe(403);
  });

  it('simulates errors on demand', async () => {
    expect((await fetch(apiUrl('/dev/status/500'))).status).toBe(500);
    expect(
      (await fetch(apiUrl('/dev/status/200'), { headers: { 'X-Mock-Status': '422' } })).status,
    ).toBe(422);
    localStorage.setItem('workhub.mock.forceStatus', '503');
    expect((await fetch(apiUrl('/dev/status/200'))).status).toBe(503);
  });

  it('expiring tokens forces a 401 until refresh', async () => {
    const { accessToken } = (await (
      await post('/auth/login', { email: 'lead@acme.test', password: MOCK_PASSWORD })
    ).json()) as LoginResponseDto;
    const auth = { Authorization: `Bearer ${accessToken}` };
    await post('/dev/expire-token', {}, auth);
    expect((await fetch(apiUrl('/auth/me'), { headers: auth })).status).toBe(401);
    const { accessToken: fresh } = (await (await post('/auth/refresh', {})).json()) as {
      accessToken: string;
    };
    expect(
      (await fetch(apiUrl('/auth/me'), { headers: { Authorization: `Bearer ${fresh}` } })).status,
    ).toBe(200);
  });
});
