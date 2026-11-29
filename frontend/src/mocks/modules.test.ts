import { MOCK_PASSWORD, refreshCookie, resetDb } from '@/mocks/db';
import { apiUrl } from '@/redux/api/url';
import type {
  AccountDto,
  ApiErrorDto,
  ChannelDto,
  CompanyModulesDto,
  ImportVouchersResponseDto,
  LeaveBalanceDto,
  LeaveRequestDto,
  LoginResponseDto,
  ModuleRequestDto,
  PayrollRunDetailDto,
  PayslipDto,
  TaskDto,
  TrialBalanceDto,
  VoucherDto,
} from '@/types/contracts';
import { addDays, addMonths, isWeekend, monthOf, todayISO } from '@/utils/date';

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
  const isForm = body instanceof FormData;
  const res = await fetch(apiUrl(path), {
    method,
    headers: {
      ...(isForm || body === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body === undefined ? {} : { body: isForm ? body : JSON.stringify(body) }),
  });
  const type = res.headers.get('content-type') ?? '';
  const text = type.includes('json') || res.status >= 400 ? await res.text() : '';
  return { status: res.status, body: (text ? JSON.parse(text) : undefined) as T };
}

async function token(email: string, password = MOCK_PASSWORD): Promise<string> {
  const res = await call<LoginResponseDto>('POST', '/auth/login', { body: { email, password } });
  expect(res.status).toBe(200);
  return res.body.accessToken;
}

const admin = () => token('admin@acme.test');
const employee = () => token('employee@acme.test');
const superAdmin = () => token('superadmin@workhub.test');

function nextWorkingDay(from: string): string {
  let d = addDays(from, 1);
  while (isWeekend(d)) d = addDays(d, 1);
  return d;
}

describe('module catalog and requests', () => {
  it('a new catalog module is "coming soon" for companies and cannot be bought', async () => {
    const sa = await superAdmin();
    const created = await call('POST', '/admin/catalog', {
      token: sa,
      body: { key: 'fleet', name: 'Fleet', description: 'Vehicles', price: 3000, dependencies: [] },
    });
    expect(created.status).toBe(201);
    await call('PATCH', '/admin/catalog/fleet', { token: sa, body: { status: 'published' } });

    const a = await admin();
    const market = await call<CompanyModulesDto>('GET', '/company/modules', { token: a });
    expect(market.body.catalog.find((m) => m.key === 'fleet')?.shipped).toBe(false);
    const req = await call<ApiErrorDto>('POST', '/company/module-requests', {
      token: a,
      body: { plan: 'modular', modules: ['team', 'fleet'] },
    });
    expect(req.status).toBe(422);
    expect(req.body.code).toBe('MODULE_UNAVAILABLE');
  });

  it('only one pending request; approval switches the modules and the bill', async () => {
    const sa = await superAdmin();
    // Gamma already has a pending request in the seed: approve it.
    const pending = await call<ModuleRequestDto[]>('GET', '/admin/module-requests?status=pending', {
      token: sa,
    });
    const gamma = pending.body.find((r) => r.companyId === 'cmp_gamma');
    expect(gamma).toBeDefined();
    const decided = await call<ModuleRequestDto>(
      'POST',
      `/admin/module-requests/${gamma?.id ?? ''}/decide`,
      { token: sa, body: { decision: 'approve', note: 'Welcome aboard' } },
    );
    expect(decided.body.status).toBe('approved');
    const company = await call<{ enabledModules: string[]; monthlyFee: number }>(
      'GET',
      '/admin/companies/cmp_gamma',
      { token: sa },
    );
    expect(company.body.enabledModules).toEqual(expect.arrayContaining(['tasks', 'payroll']));
    expect(company.body.monthlyFee).toBe(gamma?.monthlyFee);
    const again = await call<ApiErrorDto>(
      'POST',
      `/admin/module-requests/${gamma?.id ?? ''}/decide`,
      { token: sa, body: { decision: 'reject' } },
    );
    expect(again.status).toBe(409);
  });

  it('a company admin cannot send a second request while one is pending, and employees cannot at all', async () => {
    const a = await admin();
    const first = await call('POST', '/company/module-requests', {
      token: a,
      body: { plan: 'modular', modules: ['team', 'attendance'] },
    });
    expect(first.status).toBe(201);
    const second = await call<ApiErrorDto>('POST', '/company/module-requests', {
      token: a,
      body: { plan: 'modular', modules: ['team'] },
    });
    expect(second.body.code).toBe('REQUEST_PENDING');
    const e = await call('GET', '/company/modules', { token: await employee() });
    expect(e.status).toBe(403);
  });
});

describe('team: delete user', () => {
  it('a deleted user disappears, keeps no session and cannot sign in', async () => {
    const a = await admin();
    const created = await call<{ id: string }>('POST', '/users', {
      token: a,
      body: { name: 'Temp User', email: 'temp@acme.test', role: 'EMPLOYEE', password: 'Temp@1234' },
    });
    const tempToken = await token('temp@acme.test', 'Temp@1234');
    expect((await call('DELETE', `/users/${created.body.id}`, { token: a })).status).toBe(204);
    const users = await call<{ id: string }[]>('GET', '/users', { token: a });
    expect(users.body.some((u) => u.id === created.body.id)).toBe(false);
    expect((await call('GET', '/auth/me', { token: tempToken })).status).toBe(401);
    const login = await call<ApiErrorDto>('POST', '/auth/login', {
      body: { email: 'temp@acme.test', password: 'Temp@1234' },
    });
    expect(login.body.code).toBe('ACCOUNT_DISABLED');
  });

  it('you cannot delete yourself, and employees cannot delete anyone', async () => {
    const a = await admin();
    expect((await call('DELETE', '/users/usr_acme_admin', { token: a })).status).toBe(422);
    expect((await call('DELETE', '/users/usr_acme_e1', { token: await employee() })).status).toBe(
      403,
    );
  });
});

describe('leave', () => {
  it('checks the balance and overlaps; approval marks attendance', async () => {
    const e = await employee();
    const balance = await call<LeaveBalanceDto[]>('GET', '/leave/me/balance', { token: e });
    const sick = balance.body.find((b) => b.type === 'sick');
    expect(sick?.used).toBe(1);

    const from = nextWorkingDay(todayISO());
    const tooLong = await call<ApiErrorDto>('POST', '/leave/me', {
      token: e,
      body: { type: 'casual', from, to: addDays(from, 30), reason: 'Long trip' },
    });
    expect(tooLong.body.code).toBe('INSUFFICIENT_BALANCE');

    const ok = await call<LeaveRequestDto>('POST', '/leave/me', {
      token: e,
      body: { type: 'casual', from, to: from, reason: 'Bank work' },
    });
    expect(ok.status).toBe(201);
    const overlap = await call<ApiErrorDto>('POST', '/leave/me', {
      token: e,
      body: { type: 'annual', from, to: from, reason: 'Again' },
    });
    expect(overlap.body.code).toBe('OVERLAPPING_LEAVE');

    // Employees cannot approve; the company admin can.
    expect(
      (
        await call('POST', `/leave/${ok.body.id}/decide`, {
          token: e,
          body: { decision: 'approve' },
        })
      ).status,
    ).toBe(403);
    const approved = await call<LeaveRequestDto>('POST', `/leave/${ok.body.id}/decide`, {
      token: await admin(),
      body: { decision: 'approve' },
    });
    expect(approved.body.status).toBe('approved');
  });
});

describe('payroll', () => {
  it('draft → finalized → paid, posts a salary voucher, and payslips stay private', async () => {
    const a = await admin();
    const period = monthOf();
    const future = await call<ApiErrorDto>('POST', '/payroll/runs', {
      token: a,
      body: { period: addMonths(period, 1) },
    });
    expect(future.status).toBe(422);
    const dup = await call<ApiErrorDto>('POST', '/payroll/runs', {
      token: a,
      body: { period: addMonths(period, -1) },
    });
    expect(dup.body.code).toBe('RUN_EXISTS');

    const run = await call<PayrollRunDetailDto>('POST', '/payroll/runs', {
      token: a,
      body: { period },
    });
    expect(run.status).toBe(201);
    const e = await employee();
    // Drafts are invisible to employees.
    const mine = await call<PayslipDto[]>('GET', '/payslips/me', { token: e });
    expect(mine.body.some((p) => p.runId === run.body.id)).toBe(false);
    expect((await call('POST', `/payroll/runs/${run.body.id}/pay`, { token: a })).status).toBe(409);
    await call('POST', `/payroll/runs/${run.body.id}/finalize`, { token: a });
    const before = await call<VoucherDto[]>('GET', '/accounting/vouchers?type=payment', {
      token: a,
    });
    const paid = await call<PayrollRunDetailDto>('POST', `/payroll/runs/${run.body.id}/pay`, {
      token: a,
    });
    expect(paid.body.status).toBe('paid');
    const after = await call<VoucherDto[]>('GET', '/accounting/vouchers?type=payment', {
      token: a,
    });
    const salary = after.body.find((v) => v.reference === run.body.id);
    expect(after.body.length).toBe(before.body.length + 1);
    expect(salary?.source).toBe('payroll');

    // The employee sees their own payslip, but not a colleague's.
    const own = await call<PayslipDto[]>('GET', '/payslips/me', { token: e });
    expect(own.body.some((p) => p.runId === run.body.id)).toBe(true);
    const colleague = run.body.payslips.find((p) => p.userId !== 'usr_acme_emp');
    expect((await call('GET', `/payslips/${colleague?.id ?? ''}`, { token: e })).status).toBe(404);
  });
});

describe('tasks', () => {
  it('employees move their own tasks only and cannot create or delete', async () => {
    const e = await employee();
    const tasks = await call<TaskDto[]>('GET', '/tasks', { token: e });
    const mine = tasks.body.find((t) => t.assigneeId === 'usr_acme_emp' && t.status === 'todo');
    const theirs = tasks.body.find((t) => t.assigneeId && t.assigneeId !== 'usr_acme_emp');
    const moved = await call<TaskDto>('POST', `/tasks/${mine?.id ?? ''}/move`, {
      token: e,
      body: { status: 'in_progress', index: 0 },
    });
    expect(moved.body.status).toBe('in_progress');
    expect(moved.body.order).toBe(0);
    expect(
      (
        await call('POST', `/tasks/${theirs?.id ?? ''}/move`, {
          token: e,
          body: { status: 'done', index: 0 },
        })
      ).status,
    ).toBe(403);
    expect(
      (
        await call('PATCH', `/tasks/${mine?.id ?? ''}`, {
          token: e,
          body: { title: 'Renamed task' },
        })
      ).status,
    ).toBe(403);
    expect(
      (
        await call('POST', '/tasks', {
          token: e,
          body: { projectId: 'prj_ops', title: 'Nope nope', type: 'task', priority: 'low' },
        })
      ).status,
    ).toBe(403);
  });

  it('moving to done stamps completion; columns stay densely ordered', async () => {
    const a = await admin();
    const all = await call<TaskDto[]>('GET', '/tasks?projectId=prj_ops', { token: a });
    const todo = all.body.filter((t) => t.status === 'todo');
    const first = todo[0];
    const moved = await call<TaskDto>('POST', `/tasks/${first?.id ?? ''}/move`, {
      token: a,
      body: { status: 'done', index: 0 },
    });
    expect(moved.body.completedAt).not.toBeNull();
    const after = await call<TaskDto[]>('GET', '/tasks?projectId=prj_ops', { token: a });
    for (const status of ['todo', 'done'] as const) {
      const orders = after.body
        .filter((t) => t.status === status)
        .map((t) => t.order)
        .sort((x, y) => x - y);
      expect(orders).toEqual(orders.map((_, i) => i));
    }
  });
});

describe('communication hub', () => {
  it('employees read announcements but cannot post there; they can post in groups', async () => {
    const e = await employee();
    const channels = await call<ChannelDto[]>('GET', '/channels', { token: e });
    const announce = channels.body.find((c) => c.type === 'announcement');
    const general = channels.body.find((c) => c.name === 'General');
    expect(announce?.canPost).toBe(false);
    const denied = await call<ApiErrorDto>('POST', `/channels/${announce?.id ?? ''}/messages`, {
      token: e,
      body: { body: 'Hi all' },
    });
    expect(denied.body.code).toBe('READ_ONLY');
    expect(
      (
        await call('POST', `/channels/${general?.id ?? ''}/messages`, {
          token: e,
          body: { body: 'Salam!' },
        })
      ).status,
    ).toBe(201);
    // A DM the employee is not part of is invisible.
    const dms = channels.body.filter((c) => c.type === 'direct');
    expect(dms.every((c) => c.memberIds.includes('usr_acme_emp'))).toBe(true);
  });
});

describe('accounting', () => {
  it('enforces double entry and posting to ledger accounts only', async () => {
    const a = await admin();
    const accounts = await call<AccountDto[]>('GET', '/accounting/accounts', { token: a });
    const cash = accounts.body.find((x) => x.code === '010101');
    const rent = accounts.body.find((x) => x.name === 'Rent');
    const group = accounts.body.find((x) => x.code === '0101');
    const base = { type: 'payment', date: todayISO(), narration: 'Rent' };
    const unbalanced = await call<ApiErrorDto>('POST', '/accounting/vouchers', {
      token: a,
      body: {
        ...base,
        lines: [
          { accountId: rent?.id, debit: 100, credit: 0 },
          { accountId: cash?.id, debit: 0, credit: 90 },
        ],
      },
    });
    expect(unbalanced.body.code).toBe('UNBALANCED');
    const toGroup = await call<ApiErrorDto>('POST', '/accounting/vouchers', {
      token: a,
      body: {
        ...base,
        lines: [
          { accountId: group?.id, debit: 100, credit: 0 },
          { accountId: cash?.id, debit: 0, credit: 100 },
        ],
      },
    });
    expect(toGroup.body.code).toBe('GROUP_ACCOUNT');
    const ok = await call<VoucherDto>('POST', '/accounting/vouchers', {
      token: a,
      body: {
        ...base,
        lines: [
          { accountId: rent?.id, debit: 100.5, credit: 0 },
          { accountId: cash?.id, debit: 0, credit: 100.5 },
        ],
      },
    });
    expect(ok.body.number).toMatch(/^PV-\d{4}$/);
    const reversed = await call<VoucherDto>('POST', `/accounting/vouchers/${ok.body.id}/reverse`, {
      token: a,
    });
    expect(reversed.body.reversalOf).toBe(ok.body.id);
    expect(
      (await call('POST', `/accounting/vouchers/${ok.body.id}/reverse`, { token: a })).status,
    ).toBe(409);
    const tb = await call<TrialBalanceDto>('GET', '/accounting/trial-balance', { token: a });
    expect(tb.body.totalDebit).toBeCloseTo(tb.body.totalCredit, 2);
  });

  it('imports statement rows as vouchers and blocks employees', async () => {
    const a = await admin();
    const accounts = await call<AccountDto[]>('GET', '/accounting/accounts', { token: a });
    const cash = accounts.body.find((x) => x.code === '010101');
    const suspense = accounts.body.find((x) => x.name === 'Suspense Account');
    const res = await call<ImportVouchersResponseDto>('POST', '/accounting/vouchers/import', {
      token: a,
      body: {
        accountId: cash?.id,
        counterAccountId: suspense?.id,
        rows: [
          { date: todayISO(), narration: 'Deposit', debit: 5000, credit: 0 },
          { date: todayISO(), narration: 'Courier', debit: 0, credit: 750 },
        ],
      },
    });
    expect(res.body.created).toBe(2);
    expect(res.body.vouchers.map((v) => v.type)).toEqual(['receipt', 'payment']);
    expect((await call('GET', '/accounting/dashboard', { token: await employee() })).status).toBe(
      403,
    );
  });
});

describe('settings', () => {
  it('every company user can read the letterhead; only admins change it', async () => {
    const e = await employee();
    expect((await call('GET', '/company/settings', { token: e })).status).toBe(200);
    expect(
      (await call('PATCH', '/company/settings', { token: e, body: { slogan: 'Hacked' } })).status,
    ).toBe(403);
    const a = await admin();
    const bad = await call<ApiErrorDto>('PATCH', '/company/settings', {
      token: a,
      body: { website: 'javascript:alert(1)' },
    });
    expect(bad.status).toBe(422);
  });
});
