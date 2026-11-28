# WorkHub — Frontend

The WorkHub web app (React). **One app serves three portals**:

| Portal      | Path     | Roles                                                    |
| ----------- | -------- | -------------------------------------------------------- |
| Super Admin | `/admin` | `SUPER_ADMIN`, `SUPPORT`                                 |
| Company     | `/app`   | `COMPANY_ADMIN`, `HR_MANAGER`, `ACCOUNTANT`, `TEAM_LEAD` |
| Employee    | `/me`    | `EMPLOYEE`                                               |

Business modules (sold separately, toggled per company): Team Members, HR, Attendance, Payroll, Task Board, Communication Hub, Accounting.

Status: **Phase 0 + 1** (foundation, auth, routing, guards, layouts, error handling), running on mock data (MSW). No business modules are built yet.

> This is an **independent project with its own git repository**. The backend (`../backend`, NestJS) is another, separate project. The two never import each other's code; they talk only over HTTP (REST under `/api/v1`, Socket.IO for real-time). The API types live in `src/shared/types/contracts/` and are kept identical to `backend/src/common/contracts/`. The MSW mocks implement exactly those contracts. Read `CLAUDE.md` for the working rules.

---

## Quick start

Prerequisites: **Node 24** (see `.nvmrc`; ≥ 22.12 works) and **pnpm 12** via Corepack.

```bash
cd frontend
corepack enable                       # provides the pinned pnpm version
pnpm install
cp .env.example .env.local
pnpm dev                              # http://localhost:5173
```

Sign in with any demo account; every password is **`Password@123`**. The login page also has one-click demo buttons outside production.

| Email                     | Role          | Lands on | Notes                                  |
| ------------------------- | ------------- | -------- | -------------------------------------- |
| `superadmin@workhub.test` | SUPER_ADMIN   | `/admin` |                                        |
| `support@workhub.test`    | SUPPORT       | `/admin` | read-only, no Plans page               |
| `admin@acme.test`         | COMPANY_ADMIN | `/app`   | Acme: all 7 modules, blue brand        |
| `hr@acme.test`            | HR_MANAGER    | `/app`   |                                        |
| `accounts@acme.test`      | ACCOUNTANT    | `/app`   |                                        |
| `lead@acme.test`          | TEAM_LEAD     | `/app`   |                                        |
| `employee@acme.test`      | EMPLOYEE      | `/me`    |                                        |
| `admin@beta.test`         | COMPANY_ADMIN | `/app`   | Beta: only Team + Tasks, magenta brand |

The UI kit lives at **`/dev/ui`** (only when `VITE_APP_ENV=local`).

---

## Scripts

Run with `pnpm <script>`:

| Script        | What it does                                                             |
| ------------- | ------------------------------------------------------------------------ |
| `dev`         | Vite dev server                                                          |
| `build`       | Typecheck + production build (`frontend/dist`)                           |
| `preview`     | Serve the production build                                               |
| `lint`        | ESLint (max-warnings 0)                                                  |
| `typecheck`   | `tsc` for app + tooling configs                                          |
| `test`        | Vitest unit/integration tests                                            |
| `e2e`         | Playwright: builds in `test` mode (mocks on), serves with `vite preview` |
| `e2e:install` | Download the Playwright browser (first run only)                         |

To run e2e against an already-running build (for example the Docker image), use `E2E_BASE_URL=http://localhost:8080 pnpm e2e`.

Docker (a demo build on mocks, served by Nginx with an SPA fallback):

```bash
pnpm docker:build                     # docker build -t workhub-frontend:local .
docker compose up --build             # http://localhost:8080
```

---

## Tech stack and version notes

React 18.3 + TypeScript (strict, `noUncheckedIndexedAccess`) · Vite 8 · Tailwind CSS 4 (CSS-variable design tokens) · shadcn/ui-style components on Radix (`radix-ui`) + lucide-react · Redux Toolkit 2 + RTK Query · React Router 7 (data router, lazy routes) · MSW 3 · React Hook Form + Zod 4 · i18next (English / Urdu with RTL) · TanStack Table 9 · Vitest 5 + Testing Library · Playwright · ESLint 9 + Prettier · Docker + Nginx.

Everything is on its latest stable release **except** where a newer major would break a hard requirement:

| Package      | Used | Why not latest                                         |
| ------------ | ---- | ------------------------------------------------------ |
| React        | 18.3 | Required by the brief                                  |
| React Router | 7.18 | v8 requires React 19                                   |
| TypeScript   | 6.0  | `typescript-eslint` doesn't support TS 7 yet (`<6.1`)  |
| ESLint       | 9.39 | `eslint-plugin-jsx-a11y` doesn't support ESLint 10 yet |

---

## Project layout

```
frontend/
├── src/                 application code (below)
├── public/              static files (favicon, MSW worker)
├── tests/
│   ├── unit/            Vitest setup + helpers (`@tests/*` alias)
│   └── e2e/             Playwright specs
├── eslint.config.js     ESLint flat config incl. layer/module/backend boundary rules
├── tailwind.config.ts   build-time Tailwind settings (tokens live in src/styles/globals.css)
├── components.json      shadcn/ui CLI config: `pnpm dlx shadcn add <component>` writes to src/shared/ui
├── tsconfig*.json       base, app and tooling configs
├── vite.config.ts / vitest.config.ts / playwright.config.ts
├── Dockerfile + nginx.conf
├── scripts/ensure-env.mjs   creates .env.test from .env.example for tests
└── .env.example         the only committed env file
```

Unit tests sit next to the code (`*.test.ts(x)`); shared test helpers live in `tests/unit`.

### `src/`

```
app/          composition root: store/, router/ (+ guards/), providers/, App.tsx
portals/      super-admin/, company/, employee/  (layout/, pages/, routes.ts each)
modules/      team, hr, attendance, payroll, tasks, comms, accounting (routes.ts + index.ts each)
features/     auth/, tenant/, notifications/ (cross-portal capabilities)
shared/       ui/, components/{layout,data-table,feedback}/, errors/, api/, hooks/, lib/, config/, types/
mocks/        MSW: browser.ts, node.ts, handlers.ts, db/
i18n/         en.json, ur.json, i18next setup
dev/          /dev/ui showcase (local env only)
styles/       globals.css (design tokens)
```

Path aliases: `@app`, `@shared`, `@features`, `@modules`, `@portals` (+ `@mocks`, `@i18n`, `@tests`).

> API contracts (types shared with the backend by copy) live in `src/shared/types/contracts/` and are imported as `@shared/types/contracts`.

### Folder rules (enforced by ESLint `import-x/no-restricted-paths`)

```
app  →  portals  →  modules  →  features  →  shared
```

| Layer       | May import from                        | Must NOT import from               |
| ----------- | -------------------------------------- | ---------------------------------- |
| `shared/`   | `shared/` only                         | app, portals, features, modules    |
| `features/` | `shared/`, other features              | modules, portals                   |
| `modules/X` | `shared/`, `features/`, its own folder | **any other module**, portals, app |
| `portals/`  | modules, features, shared              | app                                |
| `app/`      | anything                               |                                    |

`shared/` never reads the Redux store directly. The API layer reads a structural `SessionAwareState`, and it emits `tokenRefreshed`/`sessionExpired` actions (defined in `shared/api/session.ts`) that `features/auth` reduces. When code needs to be shared between modules, move it to `shared/` (generic) or `features/` (domain capability).

---

## How it works

### Auth and session

- `POST /auth/login` returns `{ accessToken, user, role, permissions, company? }`, which feeds `authSlice` (status, token, user, role, permissions) and `tenantSlice` (company, branding, enabledModules).
- **Tokens are kept in memory only** (Redux), never in `localStorage`. The refresh token is an httpOnly cookie set by the backend.
- On app start, `bootstrapSession` calls `POST /auth/refresh`, then `GET /auth/me`. A full-screen loader shows while `status === 'checking'`.
- `shared/api/baseQuery.ts` adds `Authorization` and `X-Tenant-Id`. On a 401 it runs **one shared refresh** (concurrent 401s wait on the same refresh), retries the request **once**, and logs out if the refresh fails. Every error is normalised to `{ status, code, message, fields? }`.
- After login, `GuestRoute` redirects by role: `SUPER_ADMIN`/`SUPPORT` → `/admin`, `EMPLOYEE` → `/me`, other roles → `/app`. A `?redirect=` value is honoured only inside the user's own portal, which prevents open redirects.
- The company's `primaryColor` is written to `--primary` (with a contrast-safe `--primary-foreground`).

### Routing: manifests → router + menu

Every route is declared once:

```ts
{ path, portal, module?, roles?, permission?, lazy, nav?: { label, icon, order, primary? }, children? }
```

`buildRoutes(user, role, permissions, enabledModules)` returns **both** the router tree and the nav menu from those manifests:

- **Allowed** routes are lazy-loaded and wrapped in their guards (defence in depth).
- **Disallowed** routes never get their page code. Their path resolves only to the guard that denies them: `RoleGuard`/`PermissionGuard` render 403, and `ModuleGuard` renders the Upgrade page. They never appear in the menu.
- Another portal's paths render 403 (for example, an employee opening `/app/...`).
- The router is rebuilt whenever role, permissions or modules change (login, logout).

Guards: `GuestRoute`, `ProtectedRoute` (→ `/login?redirect=`), `RoleGuard` (→ 403), `ModuleGuard` (→ Upgrade), `PermissionGuard` (→ 403). For buttons, use `<Can permission="users:write">…</Can>`.

### Error handling

| Where                     | Component                                      | Behaviour                                       |
| ------------------------- | ---------------------------------------------- | ----------------------------------------------- |
| Whole app                 | `AppErrorBoundary`                             | Full-page fallback, Reload / Go home, logs      |
| Each portal root + layout | `RouteErrorPage`                               | `errorElement`; chunk/render/loader errors      |
| Widgets / panels          | `ModuleErrorBoundary`                          | Inline fallback with Retry (optional `onRetry`) |
| Pages                     | `NotFoundPage`, `ForbiddenPage`, `UpgradePage` |                                                 |

All logging goes through `shared/lib/logger.ts`. To add Sentry, call `setLogTransport({...})` with Sentry's capture functions; call sites stay unchanged.

### Responsive shell

Built mobile-first; the breakpoints match Tailwind's `sm` and `lg`.

- **Mobile** (< 640px): top bar, bottom nav (up to 4 `primary` items + "More") and a navigation drawer.
- **Tablet** (640–1023px): collapsible icon sidebar (collapsed by default, with tooltips).
- **Desktop** (≥ 1024px): full sidebar + top bar. The collapse state is remembered per viewport.

Layouts use logical properties throughout (`ps-*`, `ms-*`, `start-*`, `border-s`), so the Urdu locale flips the whole UI to RTL.

### Mocks (MSW)

`VITE_USE_MOCKS=true` starts the service worker before the app renders. Handlers simulate network delay and errors:

- **Error on demand:** `GET /api/dev/status/:code` returns any status.
- **Error on one request:** send header `X-Mock-Status: 500` or query `?mockStatus=422`.
- **Error on every non-auth request:** `localStorage['workhub.mock.forceStatus'] = '403'` (or use the controls on `/dev/ui`).
- **Delay:** `localStorage['workhub.mock.delayMs'] = '1500'`.
- **Expire your token:** `POST /api/dev/expire-token`, to exercise refresh-and-retry.
- **Login:** a wrong password returns 401, invalid input returns 422 with `fields`, and `error500@workhub.test` returns 500.

MSW can't set httpOnly cookies, so the mock layer simulates the refresh cookie in `sessionStorage` (`workhub.mock.refreshSession`, which holds a user ID, not a token). App code never reads it.

---

## Environment

Every `VITE_*` value is **public** (inlined into the bundle), so never put secrets in them. The env is validated with Zod (`shared/config/envSchema.ts`) **at build time** (`vite.config.ts`) and **at startup**; an invalid config fails fast with a readable message.

| Variable               | Example                  | Notes                                                                      |
| ---------------------- | ------------------------ | -------------------------------------------------------------------------- |
| `VITE_APP_NAME`        | `WorkHub`                |                                                                            |
| `VITE_APP_ENV`         | `local`                  | `local \| development \| staging \| production`. `/dev/ui` only in `local` |
| `VITE_APP_VERSION`     | `0.1.0`                  |                                                                            |
| `VITE_API_BASE_URL`    | `/api`                   | Absolute URL or path                                                       |
| `VITE_SOCKET_URL`      | `ws://localhost:5173/ws` | Reserved for real-time (next phase)                                        |
| `VITE_API_TIMEOUT_MS`  | `15000`                  |                                                                            |
| `VITE_USE_MOCKS`       | `true`                   | Must be `false` in `production`                                            |
| `VITE_TENANT_MODE`     | `path`                   | `subdomain \| path`                                                        |
| `VITE_ROOT_DOMAIN`     | `localhost`              |                                                                            |
| `VITE_DEFAULT_LOCALE`  | `en`                     | `en \| ur`                                                                 |
| `VITE_ENABLE_DEVTOOLS` | `true`                   | Redux DevTools                                                             |
| `VITE_SENTRY_DSN`      | _(empty)_                | Public DSN only                                                            |

Env files in `frontend/`:

- `.env.example`: the template to copy to `.env.local` (`.env.local` is git-ignored).
- `.env.test`: used by Vitest and e2e. It is created from `.env.example` automatically (`pretest`/`pree2e`) and git-ignored.
- Production builds get their values from real environment variables: Docker build args, or the CI workflow's `env:`. `.env.production` is git-ignored, and an invalid or missing config fails the build.

---

## Quality gates

- **Pre-commit:** `lint-staged` runs ESLint `--fix` and Prettier on staged files.
- **Commit message:** `commitlint` enforces Conventional Commits, e.g. `feat(auth): …`, `fix(router): …`.
- **Pre-push:** `pnpm typecheck && pnpm test`.
- **CI** (`.github/workflows/ci.yml`): format check → lint → typecheck → test → build (production env); Playwright e2e (report uploaded as an artifact); Docker image build.

What the tests cover:

- **Unit tests:** `authSlice`/`tenantSlice`, `baseQuery` (headers, single-flight refresh, retry once, logout on failure, error normalisation), `buildRoutes`, every guard and `<Can>`, env validation, branding, schemas, MSW handlers, DataTable and NavLinks.
- **E2E:** every seeded role lands on the right portal; an employee opening `/app/...` gets 403; `admin@beta.test` opening a disabled module sees the Upgrade page. Also deep-link redirect, session restore on reload, logout, forgot/reset, responsive layouts at three widths, and Urdu/RTL.

---

## How to add a new module (or module pages)

Example: building the **HR** module.

Each module folder already has its skeleton: `api/ components/ pages/ hooks/ mocks/ schemas/ types/ permissions.ts routes.ts index.ts`. Its routes currently point at a placeholder page.

1. **Pages** go in `src/modules/hr/pages/…`. Each page has a `default` export.
2. **Routes:** declare them in `modules/hr/routes.ts`. Each entry names its `portal`, and a module can contribute pages to several portals:

   ```ts
   import { Briefcase } from 'lucide-react';
   import type { RouteManifest } from '@shared/types/routes';

   export const routes: RouteManifest[] = [
     {
       path: 'hr',
       portal: 'app',
       module: 'hr',
       permission: 'hr:read',
       lazy: () => import('./pages/HrHomePage'),
       nav: { label: 'nav.hr', icon: Briefcase, order: 20 },
       children: [
         {
           path: 'leave',
           portal: 'app',
           module: 'hr',
           permission: 'hr:read',
           lazy: () => import('./pages/LeavePage'),
         },
       ],
     },
   ];
   ```

3. **Swap the placeholder:** in `modules/hr/routes.ts`, replace `lazy: placeholder` with the real page imports. Module availability (including dependencies like payroll → team + attendance) is enforced automatically by `buildRoutes` and `ModuleGuard`.
4. **API:** use `baseApi.injectEndpoints` in `modules/hr/api.ts`, and register any new cache tags in `shared/api/baseApi.ts` (`tagTypes`).
5. **Mocks:** add handlers in `src/mocks/handlers.ts` (or a `mocks/hr.ts` spread into it). Responses must match the contract DTOs, because the backend implements the same contract.
6. **i18n:** add keys to `i18n/en.json` and `i18n/ur.json`.
7. **Permissions and endpoints:** add new permission strings to `src/shared/types/contracts/permissions.ts` and to the module's `permissions.ts`. Add new endpoints to `contracts/dto.ts` + `contracts/api.ts` first, then type the mock with `satisfies ApiResponse<'GET /path'>`. Make the same contract change in the backend and bump `CONTRACTS_VERSION`.
8. **Shared code:** a module must never import from another module (ESLint blocks it). Move shared code to `shared/` or `features/`.
9. **Tests:** add a case to `app/router/buildRoutes.test.tsx` for the new access rules, plus unit tests next to the pages.

A **brand-new module key** additionally needs:

- `MODULE_KEYS` / `SELLABLE_MODULE_KEYS` / `MODULE_DEPENDENCIES` in `src/shared/types/contracts/modules.ts` (and the same file in the backend)
- `MODULE_FOLDERS` in `frontend/eslint.config.js`
- a `modules/<key>/` folder (`routes.ts` + `index.ts`) registered in `modules/index.ts`
- a `nav.<key>` label in both locale files

---

## Roadmap / TODO (next phases)

- Build the business modules (Team, HR, Attendance, Payroll, Tasks, Comms, Accounting) against the manifests.
- Super Admin: company registration, plans and per-company module toggles (forms + mocks).
- Tenant resolution for `VITE_TENANT_MODE=subdomain|path` (currently the tenant comes from the session).
- Real-time (`VITE_SOCKET_URL`) notifications feeding `features/notifications`.
- Sentry transport for `logger` (wire `VITE_SENTRY_DSN`).
- Bundle-size budget in CI (the RTL/i18n and MSW chunks are already split out).
- Storybook or visual regression for `shared/ui` (today: `/dev/ui`).
