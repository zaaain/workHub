import { EnvValidationError, parseEnv } from './env';

const valid = {
  VITE_APP_NAME: 'WorkHub',
  VITE_APP_ENV: 'local',
  VITE_APP_VERSION: '0.1.0',
  VITE_API_BASE_URL: '/api/',
  VITE_SOCKET_URL: 'ws://localhost:5173/ws',
  VITE_API_TIMEOUT_MS: '15000',
  VITE_USE_MOCKS: 'true',
  VITE_TENANT_MODE: 'path',
  VITE_ROOT_DOMAIN: 'localhost',
  VITE_DEFAULT_LOCALE: 'en',
  VITE_ENABLE_DEVTOOLS: 'false',
  VITE_SENTRY_DSN: '',
};

describe('parseEnv', () => {
  it('parses and coerces a valid config', () => {
    const env = parseEnv(valid);
    expect(env.VITE_USE_MOCKS).toBe(true);
    expect(env.VITE_ENABLE_DEVTOOLS).toBe(false);
    expect(env.VITE_API_TIMEOUT_MS).toBe(15000);
    expect(env.VITE_API_BASE_URL).toBe('/api');
  });

  it('fails fast listing every invalid key', () => {
    expect(() => parseEnv({ ...valid, VITE_APP_ENV: 'qa', VITE_API_TIMEOUT_MS: 'abc' })).toThrow(
      EnvValidationError,
    );
    try {
      parseEnv({ ...valid, VITE_APP_ENV: 'qa', VITE_API_TIMEOUT_MS: 'abc' });
    } catch (e) {
      const err = e as EnvValidationError;
      expect(err.issues.some((i) => i.startsWith('VITE_APP_ENV'))).toBe(true);
      expect(err.issues.some((i) => i.startsWith('VITE_API_TIMEOUT_MS'))).toBe(true);
    }
  });

  it('rejects mocks in production', () => {
    expect(() => parseEnv({ ...valid, VITE_APP_ENV: 'production' })).toThrow(/mocks/);
  });

  it('rejects a missing variable', () => {
    const { VITE_APP_NAME: _omit, ...rest } = valid;
    expect(() => parseEnv(rest)).toThrow(/VITE_APP_NAME/);
  });
});
