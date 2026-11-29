# CLAUDE.md — WorkHub backend

Guidance for Claude Code sessions opened in this folder. Follow it; if something here conflicts with
the code, say so instead of silently diverging. More detail is in README.md.

## Product

**WorkHub** (working name) is a multi-tenant SaaS for running a company internally, sold to many companies. The first target market is call centres. Each company has its own branding (logo, primary colour) and sees **only its own data**.

### Modules (switched on per company)

| Key          | Name              | Depends on       |
| ------------ | ----------------- | ---------------- |
| `core`       | Core (always on)  | —                |
| `team`       | Team Members      | —                |
| `hr`         | HR (incl. leave)  | team             |
| `attendance` | Attendance        | team             |
| `payroll`    | Payroll           | team, attendance |
| `tasks`      | Task Board        | team             |
| `comms`      | Communication Hub | team             |
| `accounting` | Accounting        | —                |

A module is usable only when it **and all of its dependencies** are enabled (`isModuleActive` in the contracts).

### Portals and roles (one frontend, three portals)

| Portal   | Roles                                                    | Purpose                                                   |
| -------- | -------------------------------------------------------- | --------------------------------------------------------- |
| `/admin` | `SUPER_ADMIN`, `SUPPORT`                                 | register companies, plans, enable modules, billing, audit |
| `/app`   | `COMPANY_ADMIN`, `HR_MANAGER`, `ACCOUNTANT`, `TEAM_LEAD` | run the company                                           |
| `/me`    | `EMPLOYEE`                                               | check-in, payslips, leave, tasks, chat                    |

The UI is fully responsive:

- **Mobile** (< 640px): bottom nav + drawer
- **Tablet** (640–1023px): icon sidebar
- **Desktop** (≥ 1024px): full sidebar

### Auth contract (both projects follow it exactly)

- `POST /api/v1/auth/login` returns `{ accessToken, user: { id, name, email, avatarUrl? }, role, permissions: string[], company?: { id, name, slug, branding: { logoUrl, primaryColor }, enabledModules: string[] } }`
- `POST /api/v1/auth/refresh` uses the refresh token from an httpOnly cookie and returns `{ accessToken }`.
- `GET /api/v1/auth/me` returns the same session shape without `accessToken`.
- `POST /api/v1/auth/logout` returns 204 and clears the cookie.
- **Access token:** JWT, 15 minutes, sent as `Authorization: Bearer …`. Requests also carry `X-Tenant-Id` (the company id).
- **Refresh token:** 7 days, httpOnly + secure cookie.
- **Permissions** are strings in the form `resource:action`, e.g. `payroll:run`.
- **Errors** always have the shape `{ status, code, message, fields? }` (`fields` is present on 422).

### Roadmap

- **Phase 0:** foundation.
- **Phase 1:** auth + app shell.
- **Phase 2:** Super Admin portal.
- **Phase 3:** people modules (team, hr, attendance, leave, employee portal).
- **Phase 4:** operations modules (payroll, tasks, comms, dashboards).
- **Phase 5:** accounting, real API everywhere, security + load testing, pilot launch.

The frontend runs ahead on MSW mock data, and the backend follows one module behind. Each module switches from mocks to the real API when its backend is ready.

## Project layout and the "separate projects" rule

```
company/              ONE git repo (github.com/zaaain/workHub): .github/ CI, .husky/ hooks, README
├── frontend/         React app        — its own package.json, lockfile, tooling, Dockerfile
└── backend/          NestJS API       — its own package.json, lockfile, tooling, Dockerfile
```

- One repository, two **separate projects**. Each has its own package.json, lockfile, node_modules, tsconfig, ESLint/Prettier, lint-staged + commitlint config, Dockerfile, env files, README and CLAUDE.md. There is no root package.json or pnpm workspace.
- Shared at the root: `.github/workflows/` (`frontend.yml`, `backend.yml`, `contracts.yml`, each filtered by path) and `.husky/` (each project's `prepare` script runs `cd .. && husky`).
- Branches: `main` = production, `dev` = integration. Work on feature branches and open PRs into `dev`; merge `dev` into `main` to release. CI runs on pushes and PRs to both.
- They **never import each other's code**. They communicate only over HTTP: REST under `/api/v1`, and Socket.IO for real-time.
- **API contracts are duplicated on purpose:** `frontend/src/types/contracts/` ⇄ `backend/src/common/contracts/`.
  - Keep them **identical**. Change both in the same piece of work, bump `CONTRACTS_VERSION`, and run `pnpm contracts:check` (it diffs against the other project; CI's `contracts.yml` checks it too).
  - Long term the backend publishes an OpenAPI spec and the frontend generates these types from it.
- Only repo-wide files (CI, hooks, root README, .gitignore) live in `company/` itself. Everything else goes inside one project.

## This project: backend

**Stack:**

- Node 24 LTS, NestJS 12 (ESM: relative imports end in `.js`), TypeScript 6 strict
- Data: Prisma 7 (`prisma-client` generator → `src/generated/prisma`, pg adapter) on PostgreSQL 17; Redis 8 (ioredis); BullMQ 6
- Real-time: Socket.IO 4 (Redis adapter)
- Validation: Zod 4
- Testing: Vitest 5 + Supertest (not Jest: Nest 12 is ESM-only)
- Tooling: Swagger; ESLint 9 + Prettier; Husky + lint-staged + commitlint; Docker (non-root) + compose (postgres, redis, mailpit); GitHub Actions

**Status:** Phase 0 foundation. `GET /api/v1/health` is the only working endpoint; the domain modules are empty shells.

### Structure (`src/`)

```
main.ts app.module.ts setup-app.ts openapi-export.ts
config/      Zod env schema (fail fast) + AppConfig (inject it; never read process.env elsewhere)
common/      auth/ context/ contracts/ decorators/ errors/ filters/ guards/ interceptors/ pipes/ utils/
database/    PrismaService (db = tenant-scoped + audited, unscoped = system only), tenant-scope.ts,
             audit.ts, RedisService, module access reader
modules/     health/ + shells: auth tenants users super-admin billing team hr attendance payroll
             tasks comms accounting  (registered in modules/index.ts)
jobs/        BullMQ (QUEUES, JobsModule)      realtime/  Socket.IO gateway + Redis adapter
prisma/      schema.prisma, migrations/       test/      e2e (Supertest) + Postgres integration
```

### Coding rules

1. **Never import frontend code.** The contracts in `src/common/contracts/` are a byte-identical copy of the frontend's.
   - Change both in the same piece of work, bump `CONTRACTS_VERSION`, and run `pnpm contracts:check`.
   - Implement endpoints exactly as `contracts/api.ts` describes.
2. **Modules:** one folder per domain under `src/modules/`. A business module never imports another business module; shared code goes to `common/`, and cross-module work goes through events or queues.
   - Business controllers must have `@RequireModule('<key>')` and `@RequirePermissions(...)`.
   - Only health, login, refresh and forgot/reset password may use `@Public()`.
3. **Tenancy:**
   - Every business table has `tenantId` (add new models to `TENANT_SCOPED_MODELS`).
   - Use `prisma.db` for all business queries. `prisma.unscoped` is for system code only, with a comment saying why.
   - **Always `await` Prisma queries inside the request.** Queries are lazy, and one awaited outside the request context runs unscoped. Background jobs must run inside `RequestContext.run({ tenantId, … })`.
4. **Audit:** creates, updates and deletes go through `prisma.db` so `AuditLog` records them. Never write to `AuditLog` by hand except through the extension.
5. **Errors:** throw `AppException` (or let Zod/Prisma errors bubble up). The global filter outputs `{ status, code, message, fields? }`. Use stable, UPPER_SNAKE `code`s.
6. **Validation:** use Zod schemas with `ZodValidationPipe` on `@Body` / `@Query` / `@Param`.
7. **Auth** (Phase 1 backend, next):
   - Access JWT: HS256, 15m, claims `{ sub, role, tid, perms, typ: 'access' }`.
   - Refresh token: 7d, in an httpOnly + secure + SameSite cookie, rotated on use and stored hashed.
   - Never put secrets in logs or responses.
8. **Config:** add every new env var to `env.schema.ts` and `.env.example`; read it via `AppConfig`. Only `.env.example` is committed.
9. **Tests:**
   - Unit specs sit next to the code (`*.spec.ts`); HTTP and database tests go in `test/*.e2e-spec.ts`.
   - Every guard, filter or tenancy change needs a test.
10. **Database changes:** edit `schema.prisma`, run `pnpm db:migrate --name <change>`, and commit the migration. CI fails on schema drift.
11. **Commits:** Conventional Commits, e.g. `feat(payroll): …`, `fix(guards): …`. Hooks: pre-commit runs lint-staged, commit-msg runs commitlint, pre-push runs typecheck + unit tests.
12. **Dependencies:** pin exact versions. pnpm 12 rejects packages published less than ~24h ago (`MINIMUM_RELEASE_AGE_VIOLATION`); pin the previous release and don't relax the policy. New install scripts need an explicit `pnpm approve-builds` decision.

### Commands

```bash
pnpm install && cp .env.example .env
docker compose up -d            # postgres, redis, mailpit
pnpm db:migrate                 # migrations
pnpm start:dev                  # http://localhost:3000/api/v1/health, docs /api/docs
pnpm lint && pnpm typecheck && pnpm test && pnpm test:e2e
pnpm build                      # dist/
pnpm docker:build               # or: docker compose --profile app up --build
pnpm openapi:export             # openapi.json (future source for frontend types)
pnpm contracts:check
```
