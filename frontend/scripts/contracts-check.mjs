#!/usr/bin/env node
/**
 * The API contracts are copied, not shared: frontend/src/shared/types/contracts must stay identical
 * to backend/src/common/contracts. Run from the frontend folder: `pnpm contracts:check`.
 * Skips (exit 0) when the sibling project isn't checked out next to this one.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const mine = resolve(root, process.argv[2] ?? 'src/shared/types/contracts');
const theirs = resolve(root, process.argv[3] ?? '../backend/src/common/contracts');

if (!existsSync(theirs)) {
  console.log(`[contracts] ${theirs} not found — skipping comparison.`);
  process.exit(0);
}

const files = (dir) =>
  readdirSync(dir).filter(
    (f) => f.endsWith('.ts') && !f.endsWith('.test.ts') && !f.endsWith('.spec.ts'),
  );
const names = new Set([...files(mine), ...files(theirs)]);
const problems = [];
for (const name of [...names].sort()) {
  const a = resolve(mine, name);
  const b = resolve(theirs, name);
  if (!existsSync(a)) problems.push(`missing here: ${name}`);
  else if (!existsSync(b)) problems.push(`missing in sibling: ${name}`);
  else if (readFileSync(a, 'utf8') !== readFileSync(b, 'utf8')) problems.push(`differs: ${name}`);
}
if (problems.length) {
  console.error(`[contracts] out of sync with ${theirs}:\n  - ${problems.join('\n  - ')}`);
  process.exit(1);
}
console.log(`[contracts] in sync (${names.size} files).`);
