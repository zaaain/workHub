# WorkHub

Multi-tenant SaaS for running a company: HR, attendance, payroll, task board, chat and accounting,
sold per module or as a complete suite.

| Folder                   | What                         | Docs                                                        |
| ------------------------ | ---------------------------- | ----------------------------------------------------------- |
| [`frontend/`](frontend/) | React 18 + Vite web app      | [README](frontend/README.md) · [CLAUDE](frontend/CLAUDE.md) |
| [`backend/`](backend/)   | NestJS API + Prisma/Postgres | [README](backend/README.md) · [CLAUDE](backend/CLAUDE.md)   |

The two are separate projects in one repository. Each has its own `package.json`, lockfile and
tooling; run commands inside the folder (`cd frontend && pnpm install`). They never import each
other's code. The API contracts are copied into both, and CI checks that they are identical.

## Branches

- `main`: production. Vercel deploys it to the production URL.
- `dev`: integration. Vercel gives it a preview URL.
- Feature branches: open a pull request into `dev`. To release, open a PR from `dev` into `main`.

## CI (GitHub Actions)

Each workflow runs on pushes and pull requests to `main` and `dev`, and only when its folder changes:

| Workflow        | Runs when                       | Checks                                                                          |
| --------------- | ------------------------------- | ------------------------------------------------------------------------------- |
| `frontend.yml`  | `frontend/**` changes           | format, lint, typecheck, unit tests, production build, Playwright, Docker       |
| `backend.yml`   | `backend/**` changes            | format, lint, typecheck, unit + e2e tests (Postgres), migrations, build, Docker |
| `contracts.yml` | either contracts folder changes | the frontend and backend contracts are identical                                |

## Git hooks

`pnpm install` in either folder installs the hooks from the root `.husky/`:

- **pre-commit:** lint-staged in each project with staged files.
- **commit-msg:** Conventional Commits (commitlint).
- **pre-push:** contracts check, then typecheck + unit tests in both projects.

## Frontend on Vercel

Settings: Root Directory `frontend`. The rest comes from [`frontend/vercel.json`](frontend/vercel.json):
the build, SPA rewrites, security headers, and skipping the build when `frontend/` did not change.

The `VITE_*` variables are public: they end up in the browser bundle. Set them in Vercel's
**Environment Variables** and never put secrets there. Until the backend is live, the deployment is
a demo that runs on the in-browser mock API:

```env
VITE_APP_NAME=WorkHub
VITE_APP_ENV=staging
VITE_APP_VERSION=0.1.0
VITE_API_BASE_URL=/api/v1
VITE_SOCKET_URL=/
VITE_API_TIMEOUT_MS=15000
VITE_USE_MOCKS=true
VITE_TENANT_MODE=path
VITE_ROOT_DOMAIN=workhub.vercel.app
VITE_DEFAULT_LOCALE=en
VITE_ENABLE_DEVTOOLS=false
VITE_SENTRY_DSN=
```

`VITE_APP_ENV=production` refuses mocks on purpose. Switch to it (with `VITE_USE_MOCKS=false`) once
the real API is deployed.
