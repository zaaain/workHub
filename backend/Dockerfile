# syntax=docker/dockerfile:1.7
# WorkHub API image.
#   docker build -t workhub-backend .                 → runtime image (node dist/main.js)
#   docker build --target migrate -t workhub-migrate . → one-off `prisma migrate deploy`

############################
# 1) deps: full install (dev deps needed to build), cached on the lockfile
############################
FROM node:24-alpine AS deps
ENV PNPM_HOME=/pnpm PATH=/pnpm:$PATH HUSKY=0 CI=true
RUN corepack enable
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY scripts/postinstall.mjs scripts/
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --frozen-lockfile

############################
# 2) build: prisma generate + nest build
############################
FROM deps AS build
COPY . .
RUN pnpm build

############################
# 3) prod-deps: runtime dependencies only
############################
FROM deps AS prod-deps
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --frozen-lockfile --prod --ignore-scripts

############################
# 4) migrate: run pending migrations (has the prisma CLI)
############################
FROM build AS migrate
CMD ["pnpm", "exec", "prisma", "migrate", "deploy"]

############################
# 5) runtime: small, non-root
############################
FROM node:24-alpine AS runtime
ENV NODE_ENV=production PORT=3000
WORKDIR /app
COPY --from=prod-deps --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/dist ./dist
COPY --chown=node:node package.json ./
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/api/v1/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "dist/main.js"]
