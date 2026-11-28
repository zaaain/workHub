import type { ApiErrorDto } from '@shared/types/contracts';

import type { SerializedError } from '@reduxjs/toolkit';
import type { FetchBaseQueryError } from '@reduxjs/toolkit/query';

/** The only error shape UI code ever sees. */
export type ApiError = ApiErrorDto;

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null;
}

function isStringRecord(v: unknown): v is Record<string, string> {
  return isRecord(v) && Object.values(v).every((x) => typeof x === 'string');
}

const DEFAULT_MESSAGES: Record<number, { code: string; message: string }> = {
  400: { code: 'BAD_REQUEST', message: 'The request was invalid.' },
  401: { code: 'UNAUTHORIZED', message: 'You need to sign in.' },
  403: { code: 'FORBIDDEN', message: 'You do not have permission to do that.' },
  404: { code: 'NOT_FOUND', message: 'Not found.' },
  409: { code: 'CONFLICT', message: 'This conflicts with existing data.' },
  422: { code: 'VALIDATION_ERROR', message: 'Some fields are invalid.' },
  429: { code: 'RATE_LIMITED', message: 'Too many requests. Slow down.' },
};

/** Normalise any RTK Query / fetch error into `{ status, code, message, fields? }`. */
export function normalizeError(error: FetchBaseQueryError): ApiError {
  if (typeof error.status === 'number') {
    const status = error.status;
    const body = isRecord(error.data) ? error.data : {};
    const fallback =
      DEFAULT_MESSAGES[status] ??
      (status >= 500
        ? { code: 'SERVER_ERROR', message: 'Something went wrong on our side.' }
        : { code: 'HTTP_ERROR', message: `Request failed (${status}).` });
    const result: ApiError = {
      status,
      code: typeof body.code === 'string' ? body.code : fallback.code,
      message: typeof body.message === 'string' ? body.message : fallback.message,
    };
    const fields = body.fields ?? body.errors;
    if (isStringRecord(fields)) result.fields = fields;
    return result;
  }
  switch (error.status) {
    case 'FETCH_ERROR':
      return { status: 0, code: 'NETWORK_ERROR', message: 'Network error. Check your connection.' };
    case 'TIMEOUT_ERROR':
      return { status: 0, code: 'TIMEOUT', message: 'The request timed out.' };
    case 'PARSING_ERROR':
      // Non-JSON error body (e.g. an HTML 502 page from a proxy): classify by HTTP status.
      if (error.originalStatus >= 400)
        return normalizeError({ status: error.originalStatus, data: null });
      return {
        status: error.originalStatus,
        code: 'PARSING_ERROR',
        message: 'Unexpected server response.',
      };
    case 'CUSTOM_ERROR':
      return { status: 0, code: 'CUSTOM_ERROR', message: error.error };
  }
}

export function isApiError(value: unknown): value is ApiError {
  return (
    isRecord(value) &&
    typeof value.status === 'number' &&
    typeof value.code === 'string' &&
    typeof value.message === 'string'
  );
}

/** Get a displayable error from anything a hook/mutation might return. */
export function toApiError(value: unknown): ApiError {
  if (isApiError(value)) return value;
  const serialized = value as SerializedError | undefined;
  return {
    status: 0,
    code: serialized?.code ?? 'UNKNOWN',
    message: serialized?.message ?? 'Unexpected error.',
  };
}
