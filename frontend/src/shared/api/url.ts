import { env } from '@shared/config/env';

/** Absolute API base URL (supports a relative VITE_API_BASE_URL such as `/api`). */
export function resolveApiBaseUrl(base: string = env.VITE_API_BASE_URL): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost';
  return new URL(base.endsWith('/') ? base : `${base}/`, origin).toString().replace(/\/$/, '');
}

export function apiUrl(path: string): string {
  return `${resolveApiBaseUrl()}${path.startsWith('/') ? path : `/${path}`}`;
}
