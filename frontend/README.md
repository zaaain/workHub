# WorkHub — Frontend

The WorkHub web app (React). **One app serves three portals**:

| Portal      | Path     | Roles                                                    |
| ----------- | -------- | -------------------------------------------------------- |
| Super Admin | `/admin` | `SUPER_ADMIN`, `SUPPORT`                                 |
| Company     | `/app`   | `COMPANY_ADMIN`, `HR_MANAGER`, `ACCOUNTANT`, `TEAM_LEAD` |
| Employee    | `/me`    | `EMPLOYEE`                                               |

Business modules (sold one by one **or** as the Complete Suite): Team Members, HR, Attendance, Payroll, Task Board, Communication Hub, Accounting.

Status: **every module is built on the frontend** and runs on mock data (MSW) that implements the API contracts exactly. The backend implements the same endpoints next, module by module.

> This is an **independent project with its own git repository**. The backend (`../backend`, NestJS) is another, separate project. The two never import each other's code; they talk only over HTTP (REST under `/api/v1`, Socket.IO for real-time). The API types live in `src/types/contracts/` and are kept identical to `backend/src/common/contracts/`. The MSW mocks implement exactly those contracts. Read `CLAUDE.md` for the working rules.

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

Sign in with one of the **three demo accounts** (one per portal); the password is **`Password@123`**. The login page has one-click demo buttons outside production.

| Email                     | Role          | Lands on | What you can do                                                              |
| ------------------------- | ------------- | -------- | ---------------------------------------------------------------------------- |
| `superadmin@workhub.test` | SUPER_ADMIN   | `/admin` | companies, module catalog + prices + suite, approve module requests, billing |
| `admin@acme.test`         | COMPANY_ADMIN | `/app`   | every module (Acme is on the Complete Suite), settings, modules & plan       |
| `employee@acme.test`      | EMPLOYEE      | `/me`    | check in/out, tasks, leave, payslips (PDF), chat, documents, progress report |

Everything else in the seed (Beta, Gamma and Delta companies, other Acme staff) is data only and cannot sign in. Users you create in the UI can sign in with the password you set: register a company in `/admin` and sign in as its admin, or add a user in `/app/team` and sign in as them.

### The complete flow

1. **Super Admin (`/admin`)**
   - **Module Catalog:** every module with its monthly price, description and status (draft / on sale / retired), plus the **Complete Suite** price. Adding a module whose screens don't exist yet announces it to companies as "Coming soon"; it can be bought once its code ships (its key becomes a `ModuleKey`).
   - **Companies:** register a company with its first admin, choose _pay per module_ or _Complete Suite_, switch modules, suspend/activate.
   - **Module Requests:** companies ask to change modules or plan; approving applies it at once and updates this month's invoice. **Billing** shows paid / due / overdue invoices.
2. **Company portal (`/app`)** — the sidebar is built from the session's modules and permissions.
   - **Modules & Plan:** the company sees what it pays, the catalog and the suite offer, and sends a request. After approval the new module appears in the sidebar straight away.
   - **Team:** add, edit, deactivate and delete users. A disabled or deleted account cannot sign in and its open sessions stop working.
   - **HR:** employee records (job, salary, CNIC, bank), documents (upload/download, type checked by content), leave approvals, and a **progress report** (attendance + tasks, score and rating) with a PDF.
   - **Attendance**, **Payroll** (draft → finalized → paid, calculated from attendance, approved leave and late arrivals; PDF payslips; posts a salary voucher when Accounting is on).
   - **Task Board:** projects and a drag-and-drop board (mouse, touch and keyboard), task details, labels, points, due dates and comments.
   - **Communication Hub:** announcements (admins post), group channels and direct messages.
   - **Accounting:** dashboard (cash flow, income vs expense, net profit, expense breakdown, financial position), chart of accounts, customers and suppliers with PDF statements, banks, double-entry vouchers (reversal instead of edits), Excel/CSV statement import, ledger, trial balance, P&L, balance sheet and receivables/payables ageing (PDF).
   - **Settings:** company profile (letterhead for every PDF), logo, brand colour, office time, grace period, leave quota and late-deduction rule.
3. **Employee portal (`/me`)**: check in/out, own tasks on the board, leave balance and requests, payslips (PDF), chat, own documents, own progress report (PDF), profile + password.

Mock data is kept in `localStorage` (`workhub.mock.db`), so what you create survives a reload. Reset it with `POST /api/dev/reset-db` or by clearing that key.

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
├── eslint.config.js     ESLint flat config incl. folder/backend boundary rules
├── tailwind.config.ts   build-time Tailwind settings (tokens live in src/styles/globals.css)
├── components.json      shadcn/ui CLI config: `pnpm dlx shadcn add <component>` writes to src/components/common
├── tsconfig*.json       base, app and tooling configs
├── vite.config.ts / vitest.config.ts / playwright.config.ts
├── Dockerfile + nginx.conf
├── scripts/ensure-env.mjs   creates .env.test from .env.example for tests
└── .env.example         the only committed env file
```

Unit tests sit next to the code (`*.test.ts(x)`); shared test helpers live in `tests/unit`.

### `src/`

Folders are organised **by type**: all Redux code in `redux/`, all reusable components in `components/`, all screens in `pages/`, and **all routes in one file** (`routes/routes.ts`).

```
src/
├── main.tsx              entry: starts MSW (if enabled) and renders <App />
├── App.tsx               providers + router
├── routes/
│   ├── routes.ts         ★ EVERY route of the app, in one file (sidebar menu is built from it)
│   ├── buildRoutes.tsx   turns routes.ts into the router tree + the sidebar/bottom-nav menu
│   ├── publicRoutes.tsx  /, /login, /forgot-password, /reset-password, 404
│   ├── AppRouter.tsx     creates the router from the current session
│   └── guards/           GuestRoute, ProtectedRoute, RoleGuard, ModuleGuard, PermissionGuard
├── redux/
│   ├── store/            store setup (index.ts) + typed hooks (useAppDispatch, useAppSelector)
│   ├── api/              RTK Query base: baseApi, baseQuery (token refresh), error normalising
│   └── containers/       one folder per domain: slice + API endpoints
│       ├── auth/         authSlice, authApi, bootstrap (session restore)
│       ├── tenant/       tenantSlice (company, branding, enabled modules)
│       └── admin/        adminApi (Super Admin endpoints)
├── components/
│   ├── common/           reusable UI: Button, Card, Input, Modal, Select, Toast, DataTable, Can, …
│   ├── layout/           AppShell, Sidebar, Topbar, MobileBottomNav, NavDrawer + the 3 portal layouts
│   └── errors/           AppErrorBoundary, ModuleErrorBoundary, ErrorLayout
├── pages/
│   ├── auth/             Login, ForgotPassword, ResetPassword
│   ├── admin/            /admin pages (Super Admin)
│   ├── company/          /app pages (company staff)
│   ├── employee/         /me pages (employees)
│   ├── errors/           NotFound, Forbidden, Upgrade, RouteErrorPage
│   └── dev/              /dev/ui showcase (local env only)
├── hooks/                useAuth, useTenant, useSession, useSignOut, useMediaQuery, useTheme, …
├── providers/            AppProviders, AuthBootstrap, BrandingSync
├── constants/            permissions.ts (permission strings grouped by module)
├── schemas/              Zod form schemas (auth.ts, …)
├── config/               env.ts + envSchema.ts (Zod-validated VITE_* env)
├── utils/                cn, logger, storage, redirect, applyBranding
├── types/                routes.ts + contracts/ (API types, copied from the backend)
├── mocks/                MSW: browser.ts, node.ts, handlers.ts, db/
├── i18n/                 en.json, ur.json, i18next setup
└── styles/               globals.css (design tokens)
```

Imports use one alias: `@/` = `src/` (e.g. `import { Button } from '@/components/common/Button'`). Test helpers use `@tests/`.

> API contracts (types shared with the backend by copy) live in `src/types/contracts/` and are imported as `@/types/contracts`.

### Folder rules (enforced by ESLint `import-x/no-restricted-paths`)

| Folder                                      | Must NOT import from                                           |
| ------------------------------------------- | -------------------------------------------------------------- |
| `types/`, `constants/`, `config/`, `utils/` | components, pages, routes, redux, providers, hooks, mocks      |
| `redux/`                                    | components, pages, routes, providers                           |
| `components/`                               | pages, routes, providers                                       |
| `pages/`                                    | routes, providers (pages are registered in `routes/routes.ts`) |

The API layer (`redux/api/`) never imports the auth slice. It reads a structural `SessionAwareState` and emits `tokenRefreshed`/`sessionExpired` actions (defined in `redux/api/session.ts`) that `redux/containers/auth/authSlice` reduces.

---

## How it works

### Auth and session

- `POST /auth/login` returns `{ accessToken, user, role, permissions, company? }`, which feeds `authSlice` (status, token, user, role, permissions) and `tenantSlice` (company, branding, enabledModules).
- **Tokens are kept in memory only** (Redux), never in `localStorage`. The refresh token is an httpOnly cookie set by the backend.
- On app start, `bootstrapSession` calls `POST /auth/refresh`, then `GET /auth/me`. A full-screen loader shows while `status === 'checking'`.
- `redux/api/baseQuery.ts` adds `Authorization` and `X-Tenant-Id`. On a 401 it runs **one shared refresh** (concurrent 401s wait on the same refresh), retries the request **once**, and logs out if the refresh fails. Every error is normalised to `{ status, code, message, fields? }`.
- After login, `GuestRoute` redirects by role: `SUPER_ADMIN`/`SUPPORT` → `/admin`, `EMPLOYEE` → `/me`, other roles → `/app`. A `?redirect=` value is honoured only inside the user's own portal, which prevents open redirects.
- The company's `primaryColor` is written to `--primary` (with a contrast-safe `--primary-foreground`).

### Routing: one routes file → router + sidebar

**Every route is declared once, in `src/routes/routes.ts`**, grouped by portal (`ADMIN_ROUTES`, `COMPANY_ROUTES`, `EMPLOYEE_ROUTES`, plus `AUTH_ROUTES` and `PORTALS`):

```ts
{ path, portal, module?, roles?, permission?, lazy, nav?: { label, icon, order, primary? }, children? }
```

`buildRoutes(user, role, permissions, enabledModules)` returns **both** the router tree and the sidebar menu from that file, so the sidebar and the router can never disagree:

- **Allowed** routes are lazy-loaded and wrapped in their guards (defence in depth).
- **Disallowed** routes never get their page code. Their path resolves only to the guard that denies them: `RoleGuard`/`PermissionGuard` render 403, and `ModuleGuard` renders the Upgrade page. They never appear in the sidebar.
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

All logging goes through `utils/logger.ts`. To add Sentry, call `setLogTransport({...})` with Sentry's capture functions; call sites stay unchanged.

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

Uploaded files are kept in IndexedDB (`workhub.mock.files`); their metadata is in the mock db.

MSW can't set httpOnly cookies, so the mock layer simulates the refresh cookie in `sessionStorage` (`workhub.mock.refreshSession`, which holds a user ID, not a token). App code never reads it.

---

## Environment

Every `VITE_*` value is **public** (inlined into the bundle), so never put secrets in them. The env is validated with Zod (`config/envSchema.ts`) **at build time** (`vite.config.ts`) and **at startup**; an invalid config fails fast with a readable message.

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

- Hooks live in the repo root `.husky/` (installed by `pnpm install`).
- **Pre-commit:** `lint-staged` runs ESLint `--fix` and Prettier on staged files.
- **Commit message:** `commitlint` enforces Conventional Commits, e.g. `feat(auth): …`, `fix(router): …`.
- **Pre-push:** `pnpm typecheck && pnpm test`.
- **CI** (root `.github/workflows/frontend.yml`, runs when `frontend/` changes on `main`/`dev` or a PR to them): format check → lint → typecheck → test → build (production env); Playwright e2e (report uploaded as an artifact); Docker image build.

What the tests cover:

- **Unit tests:** `authSlice`/`tenantSlice`, `baseQuery` (headers, single-flight refresh, retry once, logout on failure, error normalisation), `buildRoutes`, every guard and `<Can>`, env validation, branding, schemas, date utils, module pricing/dependencies, DataTable and NavLinks. The mock API tests cover the business rules: only the demo accounts sign in, tenant isolation, company registration, module dependencies, suspension, invoices, user creation, check-in/out, profile and password.
- **E2E:** each demo account lands on its portal; 403 for other portals; deep-link redirect, session restore on reload, logout, forgot/reset. Full flows: Super Admin registers a company → its admin signs in and only sees its modules (Upgrade page for the rest); marking an invoice as paid; company admin adds a user → that user signs in and checks in/out; profile update and password change. Plus responsive layouts and Urdu/RTL.

---

## How to add a new page (or a whole module)

Example: building the **HR** module's company page.

1. **Page:** create `src/pages/company/hr/HrPage.tsx` with a `default` export. Page-specific pieces can sit next to it (`pages/company/hr/components/…`); anything reused across pages goes in `components/common/`.
2. **Route + sidebar:** in `src/routes/routes.ts`, find the `hr` entry in `COMPANY_ROUTES` and swap the placeholder for the real page:

   ```ts
   {
     path: 'hr',
     portal: 'app',
     module: 'hr',
     permission: P.hr.read,
     lazy: () => import('@/pages/company/hr/HrPage'),
     nav: { label: 'nav.hr', icon: Briefcase, order: 20 },
     children: [
       { path: 'leave', portal: 'app', module: 'hr', permission: P.hr.approveLeave,
         lazy: () => import('@/pages/company/hr/LeavePage') },
     ],
   },
   ```

   The sidebar entry, the guards and the module check (including dependencies like payroll → team + attendance) all come from this one entry.

3. **API + state:** add `redux/containers/hr/hrApi.ts` with `baseApi.injectEndpoints`, plus `hrSlice.ts` if the module needs client state (register the slice in `redux/store/index.ts`). New cache tags go in `redux/api/baseApi.ts` (`tagTypes`).
4. **Forms:** Zod schemas go in `schemas/hr.ts`.
5. **Mocks:** add a `src/mocks/handlers/hr.ts` and spread it into `mocks/handlers/index.ts`; use `guard(request, { company: true, module: 'hr', permission: … })` so it behaves like the backend. Responses must match the contract DTOs, because the backend implements the same contract.
6. **i18n:** add keys to `i18n/en.json` and `i18n/ur.json`.
7. **Permissions and endpoints:** add new permission strings to `src/types/contracts/permissions.ts` and to `constants/permissions.ts`. Add new endpoints to `contracts/dto.ts` + `contracts/api.ts` first, then type the mock with `satisfies ApiResponse<'GET /path'>`. Make the same contract change in the backend and bump `CONTRACTS_VERSION`.
8. **Tests:** add a case to `routes/buildRoutes.test.tsx` for the new access rules, plus unit tests next to the pages.

A **brand-new module key** additionally needs `MODULE_KEYS` / `SELLABLE_MODULE_KEYS` / `MODULE_DEPENDENCIES` in `src/types/contracts/modules.ts` (and the same file in the backend), and a `nav.<key>` label in both locale files.

---

## Roadmap / TODO (next phases)

- Backend: implement the endpoints in `types/contracts/api.ts` module by module (auth → platform → team/HR/attendance → payroll → tasks/comms → accounting), then switch each module off mocks.
- Socket.IO for chat and task updates (the pages poll until then).
- Super Admin: audit log viewer, payment reminders, invoices as PDF.
- Accounting: sales/purchase invoices, inventory (the "Coming soon" catalog entry), tax reports.
- Tenant resolution for `VITE_TENANT_MODE=subdomain|path` (currently the tenant comes from the session).
- Real-time (`VITE_SOCKET_URL`) notifications (toasts via `notify` in `components/common/Toast.tsx`).
- Sentry transport for `logger` (wire `VITE_SENTRY_DSN`).
- Bundle-size budget in CI (the RTL/i18n and MSW chunks are already split out).
- Storybook or visual regression for `components/common` (today: `/dev/ui`).
