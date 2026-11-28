import { combineReducers, configureStore, createReducer } from '@reduxjs/toolkit';
import { createApi } from '@reduxjs/toolkit/query';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';

import { createBaseQuery } from './baseQuery';
import { normalizeError } from './errors';
import { sessionExpired, tokenRefreshed, type SessionAwareState } from './session';

const BASE = 'http://api.test';
const server = setupServer();

beforeAll(() => {
  server.listen({ onUnhandledFrame: 'error' });
});
afterEach(() => {
  server.resetHandlers();
});
afterAll(() => {
  server.close();
});

/** Test-local session reducers: shared/ is tested against its own contract, not features/. */
function sessionReducers(token: string | null, tenantId: string | null) {
  const auth = createReducer<SessionAwareState['auth'] & { status: string }>(
    { accessToken: token, status: token ? 'authenticated' : 'unauthenticated' },
    (b) =>
      b
        .addCase(tokenRefreshed, (s, a) => {
          s.accessToken = a.payload.accessToken;
        })
        .addCase(sessionExpired, () => ({ accessToken: null, status: 'unauthenticated' })),
  );
  const tenant = createReducer<SessionAwareState['tenant']>(
    { company: tenantId ? { id: tenantId } : null },
    (b) => b.addCase(sessionExpired, () => ({ company: null })),
  );
  return { auth, tenant };
}

function setup() {
  const api = createApi({
    reducerPath: 'api',
    baseQuery: createBaseQuery({ baseUrl: BASE, timeoutMs: 2000 }),
    endpoints: (build) => ({
      thing: build.query<{ ok: boolean }, void>({ query: () => '/thing' }),
      other: build.query<{ ok: boolean }, void>({ query: () => '/other' }),
      save: build.mutation<unknown, { name: string }>({
        query: (body) => ({ url: '/save', method: 'POST', body }),
      }),
    }),
  });
  const store = configureStore({
    reducer: combineReducers({
      ...sessionReducers('old-token', 'company-acme'),
      [api.reducerPath]: api.reducer,
    }),
    middleware: (gd) => gd().concat(api.middleware),
  });
  return { api, store };
}

describe('baseQuery', () => {
  it('adds Authorization and X-Tenant-Id headers', async () => {
    let seen: Headers | undefined;
    server.use(
      http.get(`${BASE}/thing`, ({ request }) => {
        seen = request.headers;
        return HttpResponse.json({ ok: true });
      }),
    );
    const { api, store } = setup();
    const res = await store.dispatch(api.endpoints.thing.initiate());
    expect(res.data).toEqual({ ok: true });
    expect(seen?.get('authorization')).toBe('Bearer old-token');
    expect(seen?.get('x-tenant-id')).toBe('company-acme');
  });

  it('refreshes once on 401 then retries the original request with the new token', async () => {
    const refresh = vi.fn();
    server.use(
      http.get(`${BASE}/thing`, ({ request }) =>
        request.headers.get('authorization') === 'Bearer new-token'
          ? HttpResponse.json({ ok: true })
          : HttpResponse.json({ code: 'TOKEN_EXPIRED', message: 'expired' }, { status: 401 }),
      ),
      http.post(`${BASE}/auth/refresh`, () => {
        refresh();
        return HttpResponse.json({ accessToken: 'new-token' });
      }),
    );
    const { api, store } = setup();
    const res = await store.dispatch(api.endpoints.thing.initiate());
    expect(res.data).toEqual({ ok: true });
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(store.getState().auth.accessToken).toBe('new-token');
    expect(store.getState().auth.status).toBe('authenticated');
  });

  it('shares a single refresh between concurrent 401s', async () => {
    const refresh = vi.fn();
    const handler = ({ request }: { request: Request }) =>
      request.headers.get('authorization') === 'Bearer new-token'
        ? HttpResponse.json({ ok: true })
        : new HttpResponse(null, { status: 401 });
    server.use(
      http.get(`${BASE}/thing`, handler),
      http.get(`${BASE}/other`, handler),
      http.post(`${BASE}/auth/refresh`, async () => {
        refresh();
        await new Promise((r) => setTimeout(r, 20));
        return HttpResponse.json({ accessToken: 'new-token' });
      }),
    );
    const { api, store } = setup();
    const [a, b] = await Promise.all([
      store.dispatch(api.endpoints.thing.initiate()),
      store.dispatch(api.endpoints.other.initiate()),
    ]);
    expect(a.data).toEqual({ ok: true });
    expect(b.data).toEqual({ ok: true });
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('logs out when refresh fails', async () => {
    server.use(
      http.get(`${BASE}/thing`, () => new HttpResponse(null, { status: 401 })),
      http.post(`${BASE}/auth/refresh`, () => new HttpResponse(null, { status: 401 })),
    );
    const { api, store } = setup();
    const res = await store.dispatch(api.endpoints.thing.initiate());
    expect(res.error).toMatchObject({ status: 401, code: 'UNAUTHORIZED' });
    expect(store.getState().auth).toMatchObject({ status: 'unauthenticated', accessToken: null });
    expect(store.getState().tenant.company).toBeNull();
  });

  it('retries only once: a second 401 after refresh is returned, not looped', async () => {
    const thing = vi.fn();
    server.use(
      http.get(`${BASE}/thing`, () => {
        thing();
        return new HttpResponse(null, { status: 401 });
      }),
      http.post(`${BASE}/auth/refresh`, () => HttpResponse.json({ accessToken: 'new-token' })),
    );
    const { api, store } = setup();
    const res = await store.dispatch(api.endpoints.thing.initiate());
    expect(res.error).toMatchObject({ status: 401 });
    expect(thing).toHaveBeenCalledTimes(2);
  });

  it('does not try to refresh for a 401 from /auth/login', async () => {
    const refresh = vi.fn();
    server.use(
      http.post(`${BASE}/auth/refresh`, () => {
        refresh();
        return HttpResponse.json({ accessToken: 'x' });
      }),
    );
    const api = createApi({
      reducerPath: 'api',
      baseQuery: createBaseQuery({ baseUrl: BASE }),
      endpoints: (b) => ({
        login: b.mutation<unknown, void>({ query: () => ({ url: '/auth/login', method: 'POST' }) }),
      }),
    });
    server.use(http.post(`${BASE}/auth/login`, () => new HttpResponse(null, { status: 401 })));
    const store = configureStore({
      reducer: combineReducers({ ...sessionReducers(null, null), api: api.reducer }),
      middleware: (gd) => gd().concat(api.middleware),
    });
    const res = await store.dispatch(api.endpoints.login.initiate());
    expect('error' in res && res.error).toMatchObject({ status: 401 });
    expect(refresh).not.toHaveBeenCalled();
  });

  it('normalises 422 validation errors with fields', async () => {
    server.use(
      http.post(`${BASE}/save`, () =>
        HttpResponse.json(
          { code: 'VALIDATION_ERROR', message: 'Invalid', fields: { name: 'Required' } },
          { status: 422 },
        ),
      ),
    );
    const { api, store } = setup();
    const res = await store.dispatch(api.endpoints.save.initiate({ name: '' }));
    expect('error' in res && res.error).toEqual({
      status: 422,
      code: 'VALIDATION_ERROR',
      message: 'Invalid',
      fields: { name: 'Required' },
    });
  });

  it('normalises 500 and network errors', async () => {
    server.use(http.get(`${BASE}/thing`, () => new HttpResponse('boom', { status: 500 })));
    const { api, store } = setup();
    const res = await store.dispatch(api.endpoints.thing.initiate());
    expect(res.error).toMatchObject({ status: 500, code: 'SERVER_ERROR' });

    server.use(http.get(`${BASE}/other`, () => HttpResponse.error()));
    const res2 = await store.dispatch(api.endpoints.other.initiate());
    expect(res2.error).toMatchObject({ status: 0, code: 'NETWORK_ERROR' });
  });
});

describe('normalizeError', () => {
  it('falls back to default messages per status', () => {
    expect(normalizeError({ status: 403, data: null })).toEqual({
      status: 403,
      code: 'FORBIDDEN',
      message: 'You do not have permission to do that.',
    });
    expect(normalizeError({ status: 'TIMEOUT_ERROR', error: 'x' })).toMatchObject({
      code: 'TIMEOUT',
    });
  });
});
