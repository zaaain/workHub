#!/usr/bin/env node
/**
 * Env files are not committed (only .env.example is). Tests and e2e need `.env.test`, so create it
 * from `.env.example` when it is missing. Usage: node scripts/ensure-env.mjs test
 */
import { copyFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const mode = process.argv[2] ?? 'test';
const target = resolve(root, `.env.${mode}`);

if (!existsSync(target)) {
  copyFileSync(resolve(root, '.env.example'), target);
  if (mode === 'test') {
    const content = readFileSync(target, 'utf8').replace(
      /^VITE_ENABLE_DEVTOOLS=.*$/m,
      'VITE_ENABLE_DEVTOOLS=false',
    );
    writeFileSync(target, content);
  }
  console.log(`[ensure-env] created .env.${mode} from .env.example`);
}
