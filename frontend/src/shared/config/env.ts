import { z } from 'zod';

const booleanString = z
  .enum(['true', 'false', '1', '0'])
  .transform((v) => v === 'true' || v === '1');

const urlOrPath = z
  .string()
  .min(1)
  .refine(
    (v) => v.startsWith('/') || URL.canParse(v),
    'Must be an absolute URL or a path starting with "/"',
  );

export const envSchema = z.object({
  VITE_APP_NAME: z.string().min(1),
  VITE_APP_ENV: z.enum(['local', 'development', 'staging', 'production']),
  VITE_APP_VERSION: z.string().min(1),
  VITE_API_BASE_URL: urlOrPath.transform((v) => v.replace(/\/+$/, '')),
  VITE_SOCKET_URL: urlOrPath,
  VITE_API_TIMEOUT_MS: z.coerce.number().int().positive().max(120_000),
  VITE_USE_MOCKS: booleanString,
  VITE_TENANT_MODE: z.enum(['subdomain', 'path']),
  VITE_ROOT_DOMAIN: z.string().min(1),
  VITE_DEFAULT_LOCALE: z.enum(['en', 'ur']),
  VITE_ENABLE_DEVTOOLS: booleanString,
  VITE_SENTRY_DSN: z.union([z.literal(''), z.url()]).default(''),
});

export type Env = z.infer<typeof envSchema>;

export class EnvValidationError extends Error {
  constructor(public readonly issues: string[]) {
    super(`Invalid environment configuration:\n${issues.map((i) => `  - ${i}`).join('\n')}`);
    this.name = 'EnvValidationError';
  }
}

export function parseEnv(source: Record<string, unknown>): Env {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    throw new EnvValidationError(
      result.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`),
    );
  }
  const env = result.data;
  if (env.VITE_APP_ENV === 'production' && env.VITE_USE_MOCKS) {
    throw new EnvValidationError(['VITE_USE_MOCKS: mocks must be disabled in production']);
  }
  return env;
}

/** Validated at import time: the app fails fast on invalid config. */
export const env: Env = parseEnv(import.meta.env);

export const isLocal = env.VITE_APP_ENV === 'local';
