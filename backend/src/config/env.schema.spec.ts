import { EnvValidationError, parseEnv } from './env.schema.js';

const valid = {
  NODE_ENV: 'development',
  PORT: '3000',
  DATABASE_URL: 'postgresql://workhub:workhub@localhost:5432/workhub',
  REDIS_URL: 'redis://localhost:6379',
  JWT_ACCESS_SECRET: 'a'.repeat(32),
  JWT_REFRESH_SECRET: 'b'.repeat(32),
  JWT_ACCESS_TTL: '15m',
  JWT_REFRESH_TTL: '7d',
  CORS_ORIGINS: 'http://localhost:5173, http://localhost:8080',
  SMTP_HOST: 'localhost',
};

describe('parseEnv', () => {
  it('parses, coerces and applies defaults', () => {
    const env = parseEnv(valid);
    expect(env.PORT).toBe(3000);
    expect(env.CORS_ORIGINS).toEqual(['http://localhost:5173', 'http://localhost:8080']);
    expect(env.SMTP_PORT).toBe(587);
    expect(env.SENTRY_DSN).toBe('');
  });

  it('fails fast and lists every problem', () => {
    try {
      parseEnv({
        ...valid,
        DATABASE_URL: 'mysql://x',
        JWT_ACCESS_SECRET: 'short',
        JWT_ACCESS_TTL: 'soon',
      });
      expect.unreachable();
    } catch (e) {
      expect(e).toBeInstanceOf(EnvValidationError);
      const issues = (e as EnvValidationError).issues.join('\n');
      expect(issues).toContain('DATABASE_URL');
      expect(issues).toContain('JWT_ACCESS_SECRET');
      expect(issues).toContain('JWT_ACCESS_TTL');
    }
  });

  it('requires different access and refresh secrets', () => {
    expect(() => parseEnv({ ...valid, JWT_REFRESH_SECRET: valid.JWT_ACCESS_SECRET })).toThrow(
      /JWT_REFRESH_SECRET/,
    );
  });

  it('is stricter in production', () => {
    expect(() =>
      parseEnv({
        ...valid,
        NODE_ENV: 'production',
        CORS_ORIGINS: '*',
        JWT_ACCESS_SECRET: 'change-me-change-me-change-me-change-me',
      }),
    ).toThrow(/CORS_ORIGINS[\s\S]*JWT_ACCESS_SECRET|JWT_ACCESS_SECRET[\s\S]*CORS_ORIGINS/);
  });
});
