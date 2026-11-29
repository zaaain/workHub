# CLAUDE.md — WorkHub frontend

Guidance for Claude Code sessions opened in this folder. Follow it; if something here conflicts with
the code, say so instead of silently diverging. Deeper detail is in README.md.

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

Companies pay **per module** or one price for the **Complete Suite** (`BillingPlan`). Prices, descriptions and what is on sale come from the **module catalog** the Super Admin manages (`catalog.ts` contracts). A catalog entry whose key is not a `ModuleKey` is "coming soon" until its screens ship. Companies change modules through **module requests** that the Super Admin approves.

### Portals and roles (one frontend, three portals)

| Portal   | Roles                                                    | Purpose                                            |
| -------- | -------------------------------------------------------- | -------------------------------------------------- |
| `/admin` | `SUPER_ADMIN`, `SUPPORT`                                 | register companies, enable modules, billing, audit |
| `/app`   | `COMPANY_ADMIN`, `HR_MANAGER`, `ACCOUNTANT`, `TEAM_LEAD` | run the company                                    |
| `/me`    | `EMPLOYEE`                                               | check-in, payslips, leave, tasks, chat             |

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

- **Done on the frontend (mocks):** foundation, auth + shell, Super Admin (companies, catalog, requests, billing), Team, HR (records, documents, leave, progress reports), Attendance, Payroll, Task Board, Communication Hub, Accounting, Settings, dashboards, PDFs.
- **Next:** the backend implements `contracts/api.ts` module by module and each module switches off mocks; Socket.IO for chat/tasks; security + load testing; pilot launch.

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

## This project: frontend

**Stack:**

- React 18.3, TypeScript (strict + `noUncheckedIndexedAccess`, no `any`), Vite 8
- Styling: Tailwind 4 with CSS-variable tokens (dark mode, per-company `--primary`, logical properties for RTL); shadcn/ui on Radix + lucide-react
- State and data: Redux Toolkit + RTK Query (one `baseApi`, `injectEndpoints`); React Router 7 (data router, lazy routes, `errorElement`)
- Mocks: MSW 3 (`VITE_USE_MOCKS`)
- Forms and tables: React Hook Form + Zod 4; TanStack Table 9
- i18n: i18next (en/ur, RTL)
- Testing: Vitest 5 + Testing Library; Playwright
- Tooling: ESLint 9 + Prettier; Husky + lint-staged + commitlint; Docker (Nginx); GitHub Actions

**Why some versions are older:** React Router stays on 7 because v8 needs React 19. TypeScript stays on 6.0 because typescript-eslint doesn't support 7. ESLint stays on 9 because jsx-a11y doesn't support 10.

### Structure (`src/`) — organised by type

```
routes/      routes.ts  ← EVERY route in ONE file (ADMIN_ROUTES, COMPANY_ROUTES, EMPLOYEE_ROUTES,
                          AUTH_ROUTES, PORTALS); the sidebar menu is built from it
             buildRoutes.tsx, publicRoutes.tsx, AppRouter.tsx, guards/
redux/       store/ (store + typed hooks) · api/ (baseApi, baseQuery, errors, session)
             containers/<domain>/ (slice + RTK Query endpoints): auth/, tenant/, admin/
components/  common/ (Button, Card, Input, Modal, Toast+notify, DataTable, Can, …)
             layout/ (AppShell, Sidebar, Topbar, MobileBottomNav, NavDrawer, portal layouts)
             errors/ (AppErrorBoundary, ModuleErrorBoundary, ErrorLayout)
pages/       auth/ admin/ company/ employee/ errors/ dev/   (one folder per portal)
hooks/       useAuth, useTenant, useSession, useSignOut, useFieldError, useMediaQuery, useTheme
providers/   AppProviders, AuthBootstrap, BrandingSync
constants/   permissions.ts (PERMISSIONS.<module>.<action>)
schemas/     Zod form schemas        config/  env + envSchema      utils/  cn, logger, storage, …
types/       routes.ts + contracts/ (API contracts shared with the backend by copy)
mocks/       MSW handlers + db/      i18n/  en.json, ur.json      styles/  globals.css (tokens)
App.tsx  main.tsx
tests/       unit/ (setup + helpers, alias @tests) and e2e/ (Playwright)   ← outside src/
```

One import alias: `@/` = `src/` (e.g. `@/components/common/Button`). Component files are PascalCase.

### Coding rules

1. **Folder boundaries** (enforced by ESLint):
   - `types/`, `constants/`, `config/`, `utils/` import nothing from components, pages, routes, redux, providers or hooks.
   - `redux/` never imports components, pages or routes. `components/` never imports pages or routes. `pages/` never imports the router.
   - Nothing may import from `../backend`.
2. **All routes live in `routes/routes.ts`** as entries `{ path, portal, module?, roles?, permission?, lazy, nav? }`. `buildRoutes(user, role, permissions, enabledModules)` builds the router **and** the sidebar menu from that file. Never hand-write a sidebar link.
   - A disallowed route never loads its page code; its path resolves only to the guard that denies it.
   - Guards: `GuestRoute`, `ProtectedRoute` (→ `/login?redirect=`), `RoleGuard` (403), `ModuleGuard` (Upgrade; honours module dependencies), `PermissionGuard` / `<Can permission="…">`.
   - Use `PERMISSIONS` from `constants/permissions.ts` rather than raw strings.
3. **Auth:**
   - The access token lives **only in Redux memory**, never in localStorage or sessionStorage.
   - On start: `/auth/refresh` then `/auth/me`, with a full-screen loader while `status === 'checking'`.
   - `baseQuery` adds `Authorization` and `X-Tenant-Id`, runs a single-flight refresh on 401, retries once, logs out on failure, and normalises errors to `ApiError`.
4. **Redux / API:** one folder per domain in `redux/containers/<domain>/` holding its slice and its endpoints (`baseApi.injectEndpoints`). Register new slices in `redux/store/index.ts`.
   - Types come from `@/types/contracts`. Add the endpoint to `contracts/api.ts` and `contracts/dto.ts` first, mirrored in the backend.
   - Every mock response must be typed with `satisfies ApiResponse<'METHOD /path'>`.
   - Mock handlers live in `mocks/handlers/` (auth, admin, company, employee, hr, payroll, tasks, comms, accounting); `guard()` there mirrors the backend guard chain (Auth → Tenant → Module → Permission), so company endpoints only ever see the caller's own company.
5. **Pages and components:** a screen goes in `pages/<portal>/…` (default export); page-only pieces may sit next to it; anything reused goes in `components/common/`. A page used by several portals (e.g. `ProfilePage`) goes in `pages/common/`.
   - **PDFs** (payslips, progress reports, statements, vouchers) are generated in the browser by `utils/pdf/documents.ts` (jsPDF, loaded on demand). Get the letterhead with `useLetterhead()` (it waits for the company settings). PDFs are always English (the built-in fonts have no Urdu glyphs).
   - **Charts:** `components/common/charts/` (LineChart, GroupedBarChart, DonutChart): dependency-free SVG with a hover tooltip and a screen-reader table; colours come from the `--chart-1..6` tokens (validated categorical palette, fixed order).
   - **Files:** uploads go through `FilePicker` (type + size checked first); the API checks the real content (magic bytes) and sanitises names. Exports to CSV use `downloadCsv` (guards against spreadsheet formula injection).
   - **Forms:** every form uses react-hook-form with `zodResolver(<schema>)` and uncontrolled inputs (`{...register('field')}`): `Input`, `NativeSelect`, `Checkbox`. Schemas live in `schemas/`, with i18n keys as messages. Show server errors with `applyServerErrors(error, setError, fields)` and `<FormAlert message={errors.root?.message} />`. Read live values with `useWatch`, not `watch`.
6. **Mocks:** MSW handlers simulate delay and 401/403/422/500. Seed data lives in `mocks/db/`. Mocks must follow the contracts exactly.
7. **UI:**
   - Use the semantic tokens (`bg-primary`, `text-muted-foreground`, …), never raw colours.
   - Use logical properties (`ms-/me-/ps-/pe-/start-/end-`) so RTL works.
   - Build mobile-first, and handle loading, empty and error states.
   - All user-facing text goes through i18n (en + ur).
8. **Errors:** `AppErrorBoundary` wraps the app, `RouteErrorPage` is every portal's `errorElement`, and `ModuleErrorBoundary` wraps widgets. Log through `utils/logger` (Sentry-ready).
9. **Env:**
   - Every `VITE_*` value is public; never put secrets in one.
   - The env is validated with Zod at build time and at startup (fail fast).
   - Only `.env.example` is committed.
10. **Tests:**
    - Unit tests sit next to the code (`*.test.ts(x)`).
    - Change routes or guards → update `routes/buildRoutes.test.tsx` / `routes/guards/guards.test.tsx`.
    - User-visible flows → add a Playwright test.
11. **Commits:** Conventional Commits, e.g. `feat(hr): …`, `fix(router): …`. Hooks: pre-commit runs lint-staged, commit-msg runs commitlint, pre-push runs typecheck + tests.
12. **Security rules the mocks enforce (and the backend must too):** every company endpoint is scoped to the caller's company (another tenant's id is a 404); permission checks per endpoint; employees only see and change their own records (tasks they are assigned, own payslips once finalized, own documents); uploads are checked by content and size; text from users (comments, chat) is rendered as plain text, never HTML; vouchers are never edited, only reversed.
13. **Dependencies:** pin exact versions. pnpm 12 rejects packages published less than ~24h ago (`MINIMUM_RELEASE_AGE_VIOLATION`); pin the previous release and don't relax the policy.

### Commands

```bash
pnpm install
cp .env.example .env.local
pnpm dev               # http://localhost:5173 (mocks on; password for demo users: Password@123)
pnpm lint              # ESLint, zero warnings
pnpm typecheck
pnpm test              # Vitest (creates .env.test from .env.example if missing)
pnpm build             # needs a valid env (.env.local or VITE_* env vars)
pnpm e2e               # Playwright against a production build with mocks (pnpm e2e:install first time)
pnpm format            # Prettier
pnpm docker:build      # Nginx image; docker compose up --build → http://localhost:8080
pnpm contracts:check   # diff contracts with ../backend/src/common/contracts
```

Demo accounts (password `Password@123`) — exactly one per portal:

- `superadmin@workhub.test` → `/admin` (Super Admin: companies, module catalog + suite, module requests, billing)
- `admin@acme.test` → `/app` (Company Admin of Acme, on the Complete Suite: every module)
- `employee@acme.test` → `/me` (Employee of Acme: check-in, tasks, leave, payslips, chat, documents, progress)

Other seeded users and companies (Beta, Gamma, Delta) are data only: they cannot sign in. Users created in the UI (a new company's admin, a new employee) can sign in with the password set for them.

Mock data lives in `src/mocks/db/` (seed per module: `seed*.ts`; business logic the backend must match: `hr.ts`, `payroll.ts`, `ledger.ts`, `catalog.ts`) and is saved in `localStorage` (`workhub.mock.db`; uploaded files in IndexedDB), so it survives a reload. `src/mocks/db/seed.test.ts` checks the seed's invariants (balanced vouchers, no negative cash, payroll totals) for several dates. Reset it with `POST /api/dev/reset-db` or by clearing that key. Tests never persist it.

To work against the real backend: set `VITE_USE_MOCKS=false`. The Vite dev server proxies `/api` and `/socket.io` to `DEV_API_PROXY_TARGET` (default `http://localhost:3000`).
