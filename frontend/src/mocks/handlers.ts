import { delay, http, HttpResponse, type HttpResponseResolver } from 'msw';
import { z } from 'zod';

import { apiUrl } from '@shared/api/url';
import {
  PLATFORM_ROLES,
  type AdminCompanyDto,
  type ApiErrorDto,
  type ApiResponse,
  type Role,
} from '@shared/types/contracts';

import {
  companies,
  expireAccessTokens,
  findUserByEmail,
  findUserById,
  loginResponseFor,
  refreshCookie,
  sessionFor,
  verifyAccessToken,
} from './db';

/*
 * Mock controls (dev only):
 *  - Network delay: `localStorage['workhub.mock.delayMs']` (default: realistic 150-400ms; 0 in tests)
 *  - Force an error on every non-auth request: `localStorage['workhub.mock.forceStatus'] = '500'`
 *  - Force an error on one request: header `X-Mock-Status: 403` or query `?mockStatus=422`
 *  - Any status on demand: GET /api/dev/status/:code
 *  - Expire your access token (to test refresh): POST /api/dev/expire-token
 */

function readSetting(key: string): string | null {
  try {
    return localStorage.getItem(`workhub.mock.${key}`);
  } catch {
    return null;
  }
}

async function networkDelay() {
  const configured = readSetting('delayMs');
  if (configured !== null) {
    await delay(Number(configured));
    return;
  }
  if (import.meta.env.MODE === 'test') return;
  await delay(150 + Math.round(Math.random() * 250));
}

export function errorResponse(
  status: number,
  code: string,
  message: string,
  fields?: Record<string, string>,
) {
  const body: ApiErrorDto = { status, code, message, ...(fields ? { fields } : {}) };
  return HttpResponse.json(body, { status });
}

const SIMULATED: Record<number, [string, string]> = {
  400: ['BAD_REQUEST', 'Simulated bad request.'],
  401: ['UNAUTHORIZED', 'Simulated unauthorized.'],
  403: ['FORBIDDEN', 'Simulated forbidden.'],
  404: ['NOT_FOUND', 'Simulated not found.'],
  422: ['VALIDATION_ERROR', 'Simulated validation error.'],
  500: ['SERVER_ERROR', 'Simulated server error.'],
  503: ['UNAVAILABLE', 'Simulated service unavailable.'],
};

function simulated(status: number) {
  const [code, message] = SIMULATED[status] ?? ['HTTP_ERROR', `Simulated ${status}.`];
  return errorResponse(
    status,
    code,
    message,
    status === 422 ? { name: 'Simulated field error' } : undefined,
  );
}

/** Wraps a resolver with delay + error simulation. */
function withMock<P extends Record<string, string | readonly string[]>>(
  resolver: HttpResponseResolver<P>,
  { auth = false }: { auth?: boolean } = {},
): HttpResponseResolver<P> {
  return async (info) => {
    await networkDelay();
    const { request } = info;
    const forced =
      request.headers.get('x-mock-status') ??
      new URL(request.url).searchParams.get('mockStatus') ??
      (auth ? null : readSetting('forceStatus'));
    if (forced && /^\d{3}$/.test(forced)) return simulated(Number(forced));
    return resolver(info);
  };
}

function requireUser(request: Request, roles?: readonly Role[]) {
  const user = verifyAccessToken(request.headers.get('authorization'));
  if (!user)
    return { error: errorResponse(401, 'TOKEN_INVALID', 'Access token missing or expired.') };
  if (roles && !roles.includes(user.role)) {
    return { error: errorResponse(403, 'FORBIDDEN', 'Your role cannot access this resource.') };
  }
  return { user };
}

const loginSchema = z.object({
  email: z.email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join('.') || 'form';
    out[key] ??= issue.message;
  }
  return out;
}

export const handlers = [
  // ---------------- auth ----------------
  http.post(
    apiUrl('/auth/login'),
    withMock(
      async ({ request }) => {
        const parsed = loginSchema.safeParse(await request.json().catch(() => null));
        if (!parsed.success) {
          return errorResponse(
            422,
            'VALIDATION_ERROR',
            'Some fields are invalid.',
            fieldErrors(parsed.error),
          );
        }
        const { email, password } = parsed.data;
        if (email === 'error500@workhub.test') return simulated(500);
        const user = findUserByEmail(email);
        if (user?.password !== password) {
          return errorResponse(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
        }
        refreshCookie.set(user.id);
        return HttpResponse.json(loginResponseFor(user) satisfies ApiResponse<'POST /auth/login'>);
      },
      { auth: true },
    ),
  ),

  http.post(
    apiUrl('/auth/refresh'),
    withMock(
      () => {
        const userId = refreshCookie.get();
        const user = userId ? findUserById(userId) : undefined;
        if (!user) return errorResponse(401, 'REFRESH_INVALID', 'No active session.');
        return HttpResponse.json({
          accessToken: loginResponseFor(user).accessToken,
        } satisfies ApiResponse<'POST /auth/refresh'>);
      },
      { auth: true },
    ),
  ),

  http.get(
    apiUrl('/auth/me'),
    withMock(
      ({ request }) => {
        const { user, error } = requireUser(request);
        if (error) return error;
        return HttpResponse.json(sessionFor(user) satisfies ApiResponse<'GET /auth/me'>);
      },
      { auth: true },
    ),
  ),

  http.post(
    apiUrl('/auth/logout'),
    withMock(
      () => {
        refreshCookie.clear();
        return new HttpResponse(null, { status: 204 });
      },
      { auth: true },
    ),
  ),

  http.post(
    apiUrl('/auth/forgot-password'),
    withMock(
      async ({ request }) => {
        const parsed = z
          .object({ email: z.email() })
          .safeParse(await request.json().catch(() => null));
        if (!parsed.success) {
          return errorResponse(422, 'VALIDATION_ERROR', 'Some fields are invalid.', {
            email: 'Enter a valid email address',
          });
        }
        // Always 200 so the endpoint cannot be used to discover accounts.
        return HttpResponse.json({ ok: true } satisfies ApiResponse<'POST /auth/forgot-password'>);
      },
      { auth: true },
    ),
  ),

  http.post(
    apiUrl('/auth/reset-password'),
    withMock(
      async ({ request }) => {
        const parsed = z
          .object({ token: z.string().min(1), password: z.string().min(8) })
          .safeParse(await request.json().catch(() => null));
        if (!parsed.success) {
          return errorResponse(
            422,
            'VALIDATION_ERROR',
            'Some fields are invalid.',
            fieldErrors(parsed.error),
          );
        }
        if (parsed.data.token === 'expired') {
          return errorResponse(
            422,
            'TOKEN_EXPIRED',
            'This reset link has expired. Request a new one.',
          );
        }
        return HttpResponse.json({ ok: true } satisfies ApiResponse<'POST /auth/reset-password'>);
      },
      { auth: true },
    ),
  ),

  // ---------------- platform ----------------
  http.get(
    apiUrl('/admin/companies'),
    withMock(({ request }) => {
      const { error } = requireUser(request, PLATFORM_ROLES);
      if (error) return error;
      const rows: AdminCompanyDto[] = companies.map(({ branding: _b, ...c }) => c);
      return HttpResponse.json(rows satisfies ApiResponse<'GET /admin/companies'>);
    }),
  ),

  // ---------------- dev helpers ----------------
  http.get(
    apiUrl('/dev/status/:code'),
    withMock(({ params }) => {
      const code = Number(params.code);
      if (code >= 200 && code < 300) return HttpResponse.json({ ok: true, status: code });
      return simulated(code);
    }),
  ),

  http.post(
    apiUrl('/dev/expire-token'),
    withMock(
      ({ request }) => {
        const { user, error } = requireUser(request);
        if (error) return error;
        expireAccessTokens(user.id);
        return HttpResponse.json({ ok: true });
      },
      { auth: true },
    ),
  ),
];
