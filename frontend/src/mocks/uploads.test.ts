// @vitest-environment node
/*
 * File uploads run in the Node environment: under jsdom, Node's multipart parser rejects jsdom's
 * File objects. The mock database is not persisted in tests, so no storage is needed.
 */
import { MOCK_PASSWORD, resetDb } from '@/mocks/db';
import { apiUrl } from '@/redux/api/url';
import type { ApiErrorDto, DocumentDto, LoginResponseDto } from '@/types/contracts';

import { server } from './node';

beforeAll(() => {
  server.listen({ onUnhandledFrame: 'error' });
});
beforeEach(() => {
  resetDb();
});
afterAll(() => {
  server.close();
});

async function token(email: string, password = MOCK_PASSWORD): Promise<string> {
  const res = await fetch(apiUrl('/auth/login'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  return ((await res.json()) as LoginResponseDto).accessToken;
}

// eslint-disable-next-line @typescript-eslint/no-unnecessary-type-parameters -- callers name the expected body type
async function send<T>(method: string, path: string, auth: string, body?: unknown) {
  const res = await fetch(apiUrl(path), {
    method,
    headers: {
      Authorization: `Bearer ${auth}`,
      ...(body === undefined || body instanceof FormData
        ? {}
        : { 'Content-Type': 'application/json' }),
    },
    ...(body === undefined ? {} : { body: body instanceof FormData ? body : JSON.stringify(body) }),
  });
  const json = res.headers.get('content-type')?.includes('json');
  return { status: res.status, body: (json ? await res.json() : undefined) as T };
}

function form(
  name: string,
  type: string,
  bytes: Uint8Array<ArrayBuffer> | string,
  category = 'identity',
) {
  const f = new FormData();
  f.append('file', new File([bytes], name, { type }));
  f.append('category', category);
  return f;
}

const PDF = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34]);
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

describe('documents', () => {
  it('checks the real file content, not the name or declared type', async () => {
    const e = await token('employee@acme.test');
    const renamed = await send<ApiErrorDto>(
      'POST',
      '/documents/me',
      e,
      form('cv.pdf', 'application/pdf', 'MZ fake exe'),
    );
    expect(renamed.body.code).toBe('FILE_INVALID');
    const html = await send<ApiErrorDto>(
      'POST',
      '/documents/me',
      e,
      form('x.html', 'text/html', '<script>'),
    );
    expect(html.body.code).toBe('FILE_INVALID');
    const big = await send<ApiErrorDto>(
      'POST',
      '/documents/me',
      e,
      form('big.pdf', 'application/pdf', new Uint8Array(6 * 1024 * 1024).fill(0x25)),
    );
    expect(big.status).toBe(422);
    const badCategory = await send<ApiErrorDto>(
      'POST',
      '/documents/me',
      e,
      form('a.pdf', 'application/pdf', PDF, 'secret'),
    );
    expect(badCategory.status).toBe(422);
  });

  it('the owner and HR can download; a colleague cannot see or delete it', async () => {
    const e = await token('employee@acme.test');
    const doc = await send<DocumentDto>(
      'POST',
      '/documents/me',
      e,
      form('../../cnic.pdf', 'application/pdf', PDF),
    );
    expect(doc.status).toBe(201);
    expect(doc.body.name).not.toContain('/');
    expect((await send('GET', `/documents/${doc.body.id}/file`, e)).status).toBe(200);
    const admin = await token('admin@acme.test');
    expect((await send('GET', `/documents/${doc.body.id}/file`, admin)).status).toBe(200);

    await send('POST', '/users', admin, {
      name: 'Other Person',
      email: 'other@acme.test',
      role: 'EMPLOYEE',
      password: 'Other@1234',
    });
    const other = await token('other@acme.test', 'Other@1234');
    expect((await send('GET', `/documents/${doc.body.id}/file`, other)).status).toBe(404);
    expect((await send('DELETE', `/documents/${doc.body.id}`, other)).status).toBe(404);
    // HR uploads to an employee's file; the employee may not delete what HR uploaded.
    const hrDoc = await send<DocumentDto>(
      'POST',
      '/hr/employees/usr_acme_emp/documents',
      admin,
      form('contract.pdf', 'application/pdf', PDF, 'contract'),
    );
    expect(hrDoc.status).toBe(201);
    expect((await send('DELETE', `/documents/${hrDoc.body.id}`, e)).status).toBe(403);
    expect((await send('DELETE', `/documents/${doc.body.id}`, e)).status).toBe(204);
  });
});

describe('company logo', () => {
  it('accepts a real PNG from the admin only', async () => {
    const admin = await token('admin@acme.test');
    const svg = await send<ApiErrorDto>(
      'POST',
      '/company/logo',
      admin,
      form('logo.svg', 'image/svg+xml', '<svg onload=alert(1)>'),
    );
    expect(svg.body.code).toBe('FILE_INVALID');
    const png = await send<{ logoUrl: string }>(
      'POST',
      '/company/logo',
      admin,
      form('logo.png', 'image/png', PNG),
    );
    expect(png.body.logoUrl.startsWith('data:image/png;base64,')).toBe(true);
    const e = await token('employee@acme.test');
    expect(
      (await send('POST', '/company/logo', e, form('logo.png', 'image/png', PNG))).status,
    ).toBe(403);
  });
});
