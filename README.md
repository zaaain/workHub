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

Every push to `main` or `dev` runs all three workflows. A pull request into them runs only the workflows whose folder changed:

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

Import the repo in Vercel and deploy; no settings are needed. Root Directory can stay `./` (uses the
root `vercel.json`) or be `frontend` (uses `frontend/vercel.json`). Both run
[`frontend/scripts/vercel.sh`](frontend/scripts/vercel.sh), which installs, builds, serves the SPA with
security headers, and skips a deployment when `frontend/` has not changed since the branch's last
successful one.

Until the backend is live, the build is a demo on the in-browser mock API (`VITE_USE_MOCKS=true`,
`VITE_APP_ENV=staging`). The defaults live in the script; any `VITE_*` value set in Vercel's
**Environment Variables** overrides them. Every `VITE_*` value is public (it ends up in the browser
bundle), so never put a secret there. When the real API is deployed, set `VITE_APP_ENV=production`
and `VITE_USE_MOCKS=false` in Vercel.
