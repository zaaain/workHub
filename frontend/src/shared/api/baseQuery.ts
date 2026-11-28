import { fetchBaseQuery, type BaseQueryFn, type FetchArgs } from '@reduxjs/toolkit/query';

import { env } from '@shared/config/env';
import type { RefreshResponseDto } from '@shared/types/contracts';

import { normalizeError, type ApiError } from './errors';
import { sessionExpired, tokenRefreshed, type SessionAwareState } from './session';
import { resolveApiBaseUrl } from './url';

export const REFRESH_PATH = '/auth/refresh';
/** Endpoints for which a 401 means "bad credentials", not "token expired". */
const NO_REAUTH_PATHS = ['/auth/login', REFRESH_PATH, '/auth/logout'];

export type AppBaseQuery = BaseQueryFn<string | FetchArgs, unknown, ApiError>;

function urlOf(args: string | FetchArgs): string {
  return typeof args === 'string' ? args : args.url;
}

export interface BaseQueryOptions {
  baseUrl?: string;
  timeoutMs?: number;
}

/**
 * fetchBaseQuery + auth/tenant headers + single-flight refresh-and-retry on 401 + error normalisation.
 */
export function createBaseQuery(options: BaseQueryOptions = {}): AppBaseQuery {
  const rawBaseQuery = fetchBaseQuery({
    baseUrl: options.baseUrl ?? resolveApiBaseUrl(),
    timeout: options.timeoutMs ?? env.VITE_API_TIMEOUT_MS,
    // The refresh token lives in an httpOnly cookie; the browser sends it for us.
    credentials: 'include',
    prepareHeaders: (headers, { getState }) => {
      const state = getState() as SessionAwareState;
      const token = state.auth.accessToken;
      const tenantId = state.tenant.company?.id;
      if (token && !headers.has('Authorization')) headers.set('Authorization', `Bearer ${token}`);
      if (tenantId && !headers.has('X-Tenant-Id')) headers.set('X-Tenant-Id', tenantId);
      headers.set('Accept', 'application/json');
      return headers;
    },
  });

  // Single-flight: concurrent 401s share one refresh request.
  let refreshInFlight: Promise<string | null> | null = null;

  const refresh = (api: Parameters<AppBaseQuery>[1], extra: Parameters<AppBaseQuery>[2]) => {
    refreshInFlight ??= (async () => {
      const res = await rawBaseQuery({ url: REFRESH_PATH, method: 'POST' }, api, extra);
      const data = res.data as Partial<RefreshResponseDto> | undefined;
      return typeof data?.accessToken === 'string' ? data.accessToken : null;
    })().finally(() => {
      refreshInFlight = null;
    });
    return refreshInFlight;
  };

  return async (args, api, extraOptions) => {
    let result = await rawBaseQuery(args, api, extraOptions);

    if (result.error?.status === 401 && !NO_REAUTH_PATHS.includes(urlOf(args))) {
      const newToken = await refresh(api, extraOptions);
      if (newToken) {
        api.dispatch(tokenRefreshed({ accessToken: newToken }));
        result = await rawBaseQuery(args, api, extraOptions); // retry exactly once
      } else {
        api.dispatch(sessionExpired());
      }
    }

    if (result.error) {
      return { error: normalizeError(result.error), meta: result.meta };
    }
    return { data: result.data, meta: result.meta };
  };
}
