import { z } from 'zod';

const duration = z.string().regex(/^\d+(ms|s|m|h|d)$/, 'Use a duration like 15m, 7d, 3600s');

const commaList = z
  .string()
  .min(1)
  .transform((v) =>
    v
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
  );

/** Every environment variable the API reads. Validated once at startup: invalid config = no boot. */
export const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65_535).default(3000),
    APP_VERSION: z.string().min(1).default('0.1.0'),

    DATABASE_URL: z
      .url()
      .refine((v) => /^postgres(ql)?:\/\//.test(v), 'Must be a postgresql:// URL'),
    REDIS_URL: z
      .url()
      .refine((v) => /^rediss?:\/\//.test(v), 'Must be a redis:// or rediss:// URL'),

    JWT_ACCESS_SECRET: z.string().min(32, 'Use at least 32 characters'),
    JWT_REFRESH_SECRET: z.string().min(32, 'Use at least 32 characters'),
    JWT_ACCESS_TTL: duration.default('15m'),
    JWT_REFRESH_TTL: duration.default('7d'),

    /** Comma-separated list of allowed browser origins (REST + Socket.IO). */
    CORS_ORIGINS: commaList,

    S3_BUCKET: z.string().default(''),
    S3_REGION: z.string().default(''),

    SMTP_HOST: z.string().min(1),
    SMTP_PORT: z.coerce.number().int().min(1).max(65_535).default(587),
    SMTP_USER: z.string().default(''),
    SMTP_PASS: z.string().default(''),

    SENTRY_DSN: z.union([z.literal(''), z.url()]).default(''),
  })
  .superRefine((env, ctx) => {
    if (env.JWT_ACCESS_SECRET === env.JWT_REFRESH_SECRET) {
      ctx.addIssue({
        code: 'custom',
        path: ['JWT_REFRESH_SECRET'],
        message: 'Must differ from JWT_ACCESS_SECRET',
      });
    }
    if (env.NODE_ENV === 'production') {
      if (env.CORS_ORIGINS.includes('*')) {
        ctx.addIssue({
          code: 'custom',
          path: ['CORS_ORIGINS'],
          message: '"*" is not allowed in production',
        });
      }
      for (const key of ['JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET'] as const) {
        if (/change[-_ ]?me|example|secret{2,}/i.test(env[key])) {
          ctx.addIssue({ code: 'custom', path: [key], message: 'Looks like a placeholder secret' });
        }
      }
    }
  });

export type Env = z.infer<typeof envSchema>;

export class EnvValidationError extends Error {
  constructor(readonly issues: string[]) {
    super(`Invalid environment configuration:\n${issues.map((i) => `  - ${i}`).join('\n')}`);
    this.name = 'EnvValidationError';
  }
}

export function parseEnv(source: Record<string, string | undefined>): Env {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    throw new EnvValidationError(
      result.error.issues.map((issue) => `${issue.path.join('.') || '(root)'}: ${issue.message}`),
    );
  }
  return result.data;
}
