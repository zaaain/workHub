import type { Env } from './env.schema.js';

/** Injectable, validated configuration. Inject `AppConfig` and read `config.env.X`. */
export class AppConfig {
  constructor(readonly env: Env) {}

  get isProduction(): boolean {
    return this.env.NODE_ENV === 'production';
  }
}
