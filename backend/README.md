# WorkHub — Backend (API)

NestJS API for WorkHub, a multi-tenant company-management SaaS. **Phase 0 foundation**: the only
working endpoint is `GET /api/v1/health`. Every domain module is an empty shell, ready for the roadmap.

> This is an **independent project with its own git repository**. The frontend (`../frontend`, React)
> is another, separate project. They never import each other's code; they talk only over HTTP:
> REST under `/api/v1`, and Socket.IO (namespace `/realtime`). The API contracts in
> `src/common/contracts/` are an identical copy of `frontend/src/types/contracts/`.
> Read `CLAUDE.md` for the working rules.

## Quick start

Prerequisites: **Node 24 LTS** (`.nvmrc`), **pnpm 12** (via Corepack) and Docker.

```bash
cd backend
corepack enable
pnpm install                 # also generates the Prisma client
cp .env.example .env
docker compose up -d         # postgres:5432, redis:6379, mailpit (SMTP 1025, UI http://localhost:8025)
pnpm db:migrate              # apply migrations (prisma migrate dev)
pnpm start:dev               # http://localhost:3000/api/v1/health · Swagger http://localhost:3000/api/docs
```

The whole stack in containers (migrations + API): `docker compose --profile app up --build`.

## Scripts

| Script                                   | What it does                                                                                            |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `start:dev` / `start` / `start:prod`     | watch mode / once / built output (`node dist/main.js`)                                                  |
| `build`                                  | `prisma generate` + `nest build` → `dist/`                                                              |
| `lint` / `typecheck` / `format`          | ESLint (zero warnings), `tsc --noEmit`, Prettier                                                        |
| `test`                                   | unit tests (Vitest, `src/**/*.spec.ts`)                                                                 |
| `test:e2e`                               | HTTP e2e tests with Supertest (`test/*.e2e-spec.ts`); the database tests run when Postgres is reachable |
| `db:migrate` / `db:deploy` / `db:studio` | `prisma migrate dev` / `migrate deploy` / Prisma Studio                                                 |
| `openapi:export`                         | build, then write `openapi.json` (CI uploads it as an artifact)                                         |
| `contracts:check`                        | diff `src/common/contracts` against `../frontend/src/types/contracts`                                   |
| `docker:build`                           | runtime image (`--target migrate` builds the migration image)                                           |

## Stack and version notes

- **Runtime and framework:** Node 24 LTS, NestJS 12 (ESM), TypeScript 6 (strict).
- **Data:** Prisma 7.10 (`prisma-client` generator + `@prisma/adapter-pg`) with PostgreSQL 17; Redis 8 (ioredis); BullMQ 6.
- **Real-time:** Socket.IO 4 with the Redis adapter.
- **Validation:** Zod 4.
- **Testing:** Vitest 5 + Supertest.
- **Tooling:** Swagger/OpenAPI; ESLint 9 + Prettier; Husky + lint-staged + commitlint; Docker (multi-stage, non-root) + docker-compose; GitHub Actions.

Deviations from the original brief, and why:

| Asked           | Used                     | Why                                                                                                                                                |
| --------------- | ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Node 20 LTS     | **Node 24 LTS**          | Node 20 reached end-of-life in April 2026, and Prisma 7 requires Node ≥ 22.18 / 24.11.                                                             |
| Jest            | **Vitest** (+ Supertest) | NestJS 12 is ESM-only and its official template uses Vitest. Jest's ESM support is still experimental. It also matches the frontend's test runner. |
| Prisma "latest" | **7.10.1**               | npm's `latest` tag points at an 8.0 release candidate.                                                                                             |

`pnpm-workspace.yaml` is **not a monorepo**: pnpm 12 stores per-project settings there. It records which dependencies may run install scripts (Prisma: yes; telemetry and optional native add-ons: no).

## Structure

```
src/
  main.ts, app.module.ts, setup-app.ts (prefix, helmet, CORS, cookies, Swagger), openapi-export.ts
  config/        Zod-validated env (fail fast), AppConfig
  common/        auth/ (JWT claims), context/ (AsyncLocalStorage request context + middleware),
                 contracts/ (API types, shared with the frontend by copy), decorators/,
                 errors/ (AppException), filters/ (global error shape), guards/ (Auth → Tenant →
                 Module → Permission), interceptors/, pipes/ (ZodValidationPipe), utils/
  database/      PrismaService (tenant filter + audit trail), tenant-scope.ts, audit.ts, Redis
  modules/       health (working) + empty shells: auth tenants users super-admin billing
                 team hr attendance payroll tasks comms accounting
  jobs/          BullMQ (queues.ts, JobsModule)
  realtime/      Socket.IO gateway (/realtime, tenant + user rooms) and Redis IO adapter
  generated/     Prisma client (git-ignored, from `prisma generate`)
prisma/          schema.prisma (Company, User, Role, Permission, CompanyModule, Plan, AuditLog), migrations/
test/            e2e specs (HTTP + Postgres integration)
```

## Design rules already enforced

- **API prefix:** `/api/v1`. CORS is limited to `CORS_ORIGINS` (credentials on). Every response carries an `x-request-id` header.
- **Errors:** every error has the shape `{ status, code, message, fields? }` (`AllExceptionsFilter`). Zod produces 422 with `fields`, Prisma P2002 maps to 409, P2025 to 404, and anything unexpected becomes a 500 without internal details.
- **Guard chain:** global and in this order:
  1. `AuthGuard` verifies the access JWT; `@Public()` skips the whole chain.
  2. `TenantGuard` pins company users to their own company. Platform staff may select one with `X-Tenant-Id`.
  3. `ModuleGuard` enforces `@RequireModule('payroll')`, including module dependencies.
  4. `PermissionGuard` enforces `@RequirePermissions('payroll:run')`.
- **Tenancy:** every business table has `tenantId`. `prisma.db` (the client to use everywhere) forces the request's tenant into every where/create and rejects cross-tenant writes. `prisma.unscoped` is for system code only.
- **Audit:** every create/update/delete through `prisma.db` writes an `AuditLog` row with the actor, tenant, request ID, IP and redacted changes.
- **Real-time:** sockets authenticate with the access token (`auth: { token }`) and join `tenant:<id>` and `user:<id>` rooms only.
- **Env:** validated with Zod at startup; invalid config prints every problem and exits. Production also rejects `CORS_ORIGINS=*` and placeholder secrets.

## Environment

See `.env.example` (the only committed env file). The required variables come from the brief:

- **Runtime:** `NODE_ENV`, `PORT`
- **Data stores:** `DATABASE_URL`, `REDIS_URL`
- **Auth:** `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `JWT_ACCESS_TTL` (15m), `JWT_REFRESH_TTL` (7d)
- **Web:** `CORS_ORIGINS`
- **Storage:** `S3_BUCKET`, `S3_REGION`
- **Mail:** `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS`
- **Monitoring:** `SENTRY_DSN`

Two optional additions: `SMTP_PORT` (default 587; Mailpit uses 1025) and `APP_VERSION` (reported by `/health`).

## CI

The root `.github/workflows/backend.yml` runs when `backend/` changes on `main`/`dev` or a PR to them:

1. Install, format check, lint, typecheck and unit tests.
2. e2e tests, with a Postgres service container.
3. `prisma migrate deploy` plus a schema-drift check.
4. Build, OpenAPI export (uploaded as an artifact) and the Docker image build.
