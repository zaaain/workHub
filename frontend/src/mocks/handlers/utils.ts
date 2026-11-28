import { delay, HttpResponse, type HttpResponseResolver } from 'msw';
import { type z } from 'zod';

import {
  findCompany,
  verifyAccessToken,
  ROLE_PERMISSIONS,
  type MockCompany,
  type MockUser,
} from '@/mocks/db';
import { apiUrl } from '@/redux/api/url';
import {
  isModuleActive,
  type ApiErrorDto,
  type ModuleKey,
  type Permission,
  type Role,
} from '@/types/contracts';

/*
 * Mock controls (dev only):
 *  - Network delay: `localStorage['workhub.mock.delayMs']` (default: realistic 150-400ms; 0 in tests)
 *  - Force an error on every non-auth request: `localStorage['workhub.mock.forceStatus'] = '500'`
 *  - Force an error on one request: header `X-Mock-Status: 403` or query `?mockStatus=422`
 *  - Any status on demand: GET /api/dev/status/:code
 *  - Expire your access token (to test refresh): POST /api/dev/expire-token
 *  - Reset all mock data to the seed: POST /api/dev/reset-db
 */

export { apiUrl };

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

export function simulated(status: number) {
  const [code, message] = SIMULATED[status] ?? ['HTTP_ERROR', `Simulated ${status}.`];
  return errorResponse(
    status,
    code,
    message,
    status === 422 ? { name: 'Simulated field error' } : undefined,
  );
}

/** Wraps a resolver with delay + error simulation. */
export function withMock<P extends Record<string, string | readonly string[]>>(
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

export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join('.') || 'form';
    out[key] ??= issue.message;
  }
  return out;
}

export function validationError(error: z.ZodError) {
  return errorResponse(422, 'VALIDATION_ERROR', 'Some fields are invalid.', fieldErrors(error));
}

/** Parse a JSON body with a schema: `{ data }` or `{ error }` (a 422 response). */
export async function readBody<S extends z.ZodType>(
  request: Request,
  schema: S,
): Promise<{ data: z.infer<S>; error?: never } | { data?: never; error: Response }> {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  return parsed.success ? { data: parsed.data } : { error: validationError(parsed.error) };
}

interface Access {
  roles?: readonly Role[];
  permission?: Permission;
  /** Scope to the caller's company (and require this module, if given). */
  company?: boolean;
  module?: ModuleKey;
}

interface Granted {
  user: MockUser;
  company: MockCompany | undefined;
  error?: never;
}
interface GrantedCompany {
  user: MockUser;
  company: MockCompany;
  error?: never;
}
interface Denied {
  error: Response;
  user?: never;
  company?: never;
}

/**
 * The mock version of the backend guard chain: Auth → Tenant → Module → Permission.
 * Company-scoped endpoints only ever see the caller's own company.
 */
export function guard(
  request: Request,
  access: Access & { company: true },
): GrantedCompany | Denied;
export function guard(request: Request, access?: Access): Granted | Denied;
export function guard(request: Request, access: Access = {}): Granted | Denied {
  const user = verifyAccessToken(request.headers.get('authorization'));
  if (!user)
    return { error: errorResponse(401, 'TOKEN_INVALID', 'Access token missing or expired.') };
  if (access.roles && !access.roles.includes(user.role)) {
    return { error: errorResponse(403, 'FORBIDDEN', 'Your role cannot access this resource.') };
  }
  const company = findCompany(user.companyId);
  if (access.company || access.module) {
    if (!company)
      return { error: errorResponse(403, 'TENANT_REQUIRED', 'A company account is required.') };
    if (company.status === 'suspended') {
      return {
        error: errorResponse(403, 'COMPANY_SUSPENDED', 'This company account is suspended.'),
      };
    }
    if (access.module && !isModuleActive(access.module, company.enabledModules)) {
      return {
        error: errorResponse(
          403,
          'MODULE_NOT_ENABLED',
          `The ${access.module} module is not enabled.`,
        ),
      };
    }
  }
  if (access.permission && !ROLE_PERMISSIONS[user.role].includes(access.permission)) {
    return {
      error: errorResponse(403, 'PERMISSION_DENIED', `Missing permission ${access.permission}.`),
    };
  }
  return { user, company };
}
