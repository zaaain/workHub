import { parseEnv, type Env } from './envSchema';

export { EnvValidationError, envSchema, parseEnv, type Env } from './envSchema';

/** Validated at import time: the app fails fast on invalid config. */
export const env: Env = parseEnv(import.meta.env);

export const isLocal = env.VITE_APP_ENV === 'local';
