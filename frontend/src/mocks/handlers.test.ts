import { DEMO_ACCOUNTS, MOCK_PASSWORD, refreshCookie, resetDb } from '@/mocks/db';
import { apiUrl } from '@/redux/api/url';
import type {
  AdminCompanyDetailDto,
  AdminCompanyDto,
  ApiErrorDto,
  AttendanceRecordDto,
  CompanyUserDto,
  InvoiceDto,
  LoginResponseDto,
  PlatformDashboardDto,
} from '@/types/contracts';

import { server } from './node';

beforeAll(() => {
  server.listen({ onUnhandledFrame: 'error' });
});
beforeEach(() => {
  resetDb();
});
afterEach(() => {
  server.resetHandlers();
  refreshCookie.clear();
  localStorage.clear();
});
afterAll(() => {
  server.close();
});

// eslint-disable-next-line @typescript-eslint/no-unnecessary-type-parameters -- callers name the expected body type
async function call<T = unknown>(
  method: string,
  path: string,
  { body, token }: { body?: unknown; token?: string } = {},
): Promise<{ status: number; body: T }> {
  const res = await fetch(apiUrl(path), {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const text = await res.text();
  return { status: res.status, body: (text ? JSON.parse(text) : undefined) as T };
}

async function login(email: string, password = MOCK_PASSWORD): Promise<LoginResponseDto> {
  const res = await call<LoginResponseDto>('POST', '/auth/login', { body: { email, password } });
  expect(res.status).toBe(200);
  return res.body;
}

describe('auth', () => {
  it.each(DEMO_ACCOUNTS.map((a) => [a.email, a.role] as const))(
    'demo account %s signs in as %s',
    async (email, role) => {
      const session = await login(email);
      expect(session.role).toBe(role);
      expect(session.accessToken).toBeTruthy();
    },
  );

  it('only the three demo accounts can sign in out of the box', async () => {
    expect(DEMO_ACCOUNTS).toHaveLength(3);
    for (const email of ['support@workhub.test', 'hr@acme.test', 'admin@beta.test']) {
      const res = await call('POST', '/auth/login', { body: { email, password: MOCK_PASSWORD } });
      expect(res.status).toBe(401);
    }
  });

  it('the company login carries the company and its modules (they drive the sidebar)', async () => {
    const session = await login('admin@acme.test');
    expect(session.company?.name).toBe('Acme Corporation');
    expect(session.company?.enabledModules).toContain('attendance');
    expect(session.permissions).toContain('users:write');
  });

  it('returns 401 for a wrong password and 422 for invalid input', async () => {
    expect(
      (await call('POST', '/auth/login', { body: { email: 'admin@acme.test', password: 'x' } }))
        .status,
    ).toBe(401);
    const res = await call<ApiErrorDto>('POST', '/auth/login', {
      body: { email: 'nope', password: '' },
    });
    expect(res.status).toBe(422);
    expect(Object.keys(res.body.fields ?? {})).toEqual(
      expect.arrayContaining(['email', 'password']),
    );
  });
});

describe('super admin', () => {
  it('sees every company with fees and billing status', async () => {
    const { accessToken: token } = await login('superadmin@workhub.test');
    const res = await call<AdminCompanyDto[]>('GET', '/admin/companies', { token });
    expect(res.body.map((c) => c.name)).toEqual([
      'Acme Corporation',
      'Beta Logistics',
      'Delta Retail',
      'Gamma Call Center',
    ]);
    const gamma = res.body.find((c) => c.slug === 'gamma');
    expect(gamma?.billingStatus).toBe('overdue');
    expect(gamma?.monthlyFee).toBe(5000 + 8000 + 6000 + 4000);
    const dash = await call<PlatformDashboardDto>('GET', '/admin/dashboard', { token });
    expect(dash.body.companies.total).toBe(4);
    expect(dash.body.revenueByMonth).toHaveLength(6);
  });

  it('registers a company whose admin can then sign in to the company portal', async () => {
    const { accessToken: token } = await login('superadmin@workhub.test');
    const res = await call<AdminCompanyDetailDto>('POST', '/admin/companies', {
      token,
      body: {
        name: 'Zeta Calls',
        slug: 'zeta',
        primaryColor: '#123456',
        status: 'active',
        plan: 'modular',
        enabledModules: ['team', 'attendance'],
        admin: { name: 'Zara Admin', email: 'zara@zeta.test', password: 'Secret@123' },
      },
    });
    expect(res.status).toBe(201);
    expect(res.body.enabledModules).toEqual(['core', 'team', 'attendance']);
    expect(res.body.invoices).toHaveLength(1);
    expect(res.body.invoices[0]?.amount).toBe(11000);

    const session = await login('zara@zeta.test', 'Secret@123');
    expect(session.role).toBe('COMPANY_ADMIN');
    expect(session.company?.slug).toBe('zeta');
  });

  it('rejects a module selection whose dependencies are missing', async () => {
    const { accessToken: token } = await login('superadmin@workhub.test');
    const res = await call<ApiErrorDto>('PATCH', '/admin/companies/cmp_beta', {
      token,
      body: { enabledModules: ['payroll'] },
    });
    expect(res.status).toBe(422);
    expect(res.body.code).toBe('MODULE_DEPENDENCY');
  });

  it('suspending a company blocks its users from signing in', async () => {
    const { accessToken: token } = await login('superadmin@workhub.test');
    await call('PATCH', '/admin/companies/cmp_acme', { token, body: { status: 'suspended' } });
    const res = await call<ApiErrorDto>('POST', '/auth/login', {
      body: { email: 'admin@acme.test', password: MOCK_PASSWORD },
    });
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('COMPANY_SUSPENDED');
  });

  it('marks an invoice as paid', async () => {
    const { accessToken: token } = await login('superadmin@workhub.test');
    const overdue = await call<InvoiceDto[]>('GET', '/admin/invoices?status=overdue', { token });
    const first = overdue.body[0];
    expect(first?.status).toBe('overdue');
    const paid = await call<InvoiceDto>('POST', `/admin/invoices/${first?.id ?? ''}/pay`, {
      token,
    });
    expect(paid.body.status).toBe('paid');
  });

  it('company users cannot call platform endpoints', async () => {
    const { accessToken: token } = await login('admin@acme.test');
    expect((await call('GET', '/admin/companies', { token })).status).toBe(403);
  });
});

describe('company portal', () => {
  it('lists only users of the caller’s own company', async () => {
    const { accessToken: token } = await login('admin@acme.test');
    const res = await call<CompanyUserDto[]>('GET', '/users', { token });
    expect(res.body.length).toBeGreaterThan(5);
    expect(res.body.every((u) => u.email.endsWith('@acme.test'))).toBe(true);
  });

  it('cannot edit a user of another company (404, tenant isolation)', async () => {
    const { accessToken: token } = await login('admin@acme.test');
    const res = await call('PATCH', '/users/usr_beta_e1', { token, body: { name: 'Hacked' } });
    expect(res.status).toBe(404);
  });

  it('creates a user who can then sign in to their portal', async () => {
    const { accessToken: token } = await login('admin@acme.test');
    const created = await call<CompanyUserDto>('POST', '/users', {
      token,
      body: { name: 'New Hire', email: 'new@acme.test', role: 'EMPLOYEE', password: 'Welcome@1' },
    });
    expect(created.status).toBe(201);
    const session = await login('new@acme.test', 'Welcome@1');
    expect(session.role).toBe('EMPLOYEE');

    const dup = await call<ApiErrorDto>('POST', '/users', {
      token,
      body: { name: 'Again', email: 'new@acme.test', role: 'EMPLOYEE', password: 'Welcome@1' },
    });
    expect(dup.status).toBe(409);
    expect(dup.body.fields).toHaveProperty('email');
  });

  it('cannot deactivate yourself', async () => {
    const { accessToken: token, user } = await login('admin@acme.test');
    const res = await call<ApiErrorDto>('PATCH', `/users/${user.id}`, {
      token,
      body: { status: 'inactive' },
    });
    expect(res.status).toBe(422);
  });

  it('employees cannot list company users', async () => {
    const { accessToken: token } = await login('employee@acme.test');
    expect((await call('GET', '/users', { token })).status).toBe(403);
  });
});

describe('employee portal', () => {
  it('checks in once, then out', async () => {
    const { accessToken: token } = await login('employee@acme.test');
    const first = await call<AttendanceRecordDto>('POST', '/attendance/check-in', { token });
    expect(first.status).toBe(201);
    expect(first.body.checkIn).toBeTruthy();
    expect((await call('POST', '/attendance/check-in', { token })).status).toBe(409);
    const out = await call<AttendanceRecordDto>('POST', '/attendance/check-out', { token });
    expect(out.body.checkOut).toBeTruthy();
    expect((await call('POST', '/attendance/check-out', { token })).status).toBe(409);
  });

  it('updates the profile and changes the password', async () => {
    const { accessToken: token } = await login('employee@acme.test');
    const profile = await call<{ name: string }>('PATCH', '/profile', {
      token,
      body: { name: 'Zainab R.', phone: '+92 300 0000000' },
    });
    expect(profile.body.name).toBe('Zainab R.');

    const wrong = await call<ApiErrorDto>('POST', '/profile/change-password', {
      token,
      body: { currentPassword: 'nope', newPassword: 'Another@123' },
    });
    expect(wrong.status).toBe(422);
    expect(wrong.body.fields).toHaveProperty('currentPassword');

    const ok = await call('POST', '/profile/change-password', {
      token,
      body: { currentPassword: MOCK_PASSWORD, newPassword: 'Another@123' },
    });
    expect(ok.status).toBe(200);
    await login('employee@acme.test', 'Another@123');
  });
});
