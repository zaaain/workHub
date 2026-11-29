#!/usr/bin/env node
/** Generate the Prisma client after install, when the schema is present (it isn't in the Docker deps layer). */
import { execSync } from 'node:child_process';
import { existsSync } from 'node:fs';

if (existsSync('prisma/schema.prisma')) {
  execSync('prisma generate', { stdio: 'inherit' });
}
