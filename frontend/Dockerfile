# syntax=docker/dockerfile:1.7
# Frontend image. Build context is the repo root because the app depends on the shared/ contracts:
#   docker build -f frontend/Dockerfile -t workhub-frontend .
# Only frontend/ and shared/ are copied in; the backend is never part of this image.

############################
# 1) deps: install once, cached on lockfile
############################
FROM node:24-alpine AS deps
ENV PNPM_HOME=/pnpm PATH=/pnpm:$PATH HUSKY=0 CI=true
RUN corepack enable
WORKDIR /repo
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY frontend/package.json frontend/
COPY shared/package.json shared/
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --frozen-lockfile --filter @workhub/frontend...

############################
# 2) build: typecheck + vite build
############################
FROM deps AS build
# VITE_* values are PUBLIC and baked into the bundle. Never pass secrets here.
ARG VITE_APP_NAME=WorkHub
ARG VITE_APP_ENV=development
ARG VITE_APP_VERSION=0.1.0
ARG VITE_API_BASE_URL=/api
ARG VITE_SOCKET_URL=/ws
ARG VITE_API_TIMEOUT_MS=15000
ARG VITE_USE_MOCKS=true
ARG VITE_TENANT_MODE=path
ARG VITE_ROOT_DOMAIN=localhost
ARG VITE_DEFAULT_LOCALE=en
ARG VITE_ENABLE_DEVTOOLS=false
ARG VITE_SENTRY_DSN=
ENV VITE_APP_NAME=$VITE_APP_NAME \
    VITE_APP_ENV=$VITE_APP_ENV \
    VITE_APP_VERSION=$VITE_APP_VERSION \
    VITE_API_BASE_URL=$VITE_API_BASE_URL \
    VITE_SOCKET_URL=$VITE_SOCKET_URL \
    VITE_API_TIMEOUT_MS=$VITE_API_TIMEOUT_MS \
    VITE_USE_MOCKS=$VITE_USE_MOCKS \
    VITE_TENANT_MODE=$VITE_TENANT_MODE \
    VITE_ROOT_DOMAIN=$VITE_ROOT_DOMAIN \
    VITE_DEFAULT_LOCALE=$VITE_DEFAULT_LOCALE \
    VITE_ENABLE_DEVTOOLS=$VITE_ENABLE_DEVTOOLS \
    VITE_SENTRY_DSN=$VITE_SENTRY_DSN
COPY shared/ shared/
COPY frontend/ frontend/
RUN pnpm --filter @workhub/frontend build

############################
# 3) runtime: static files on unprivileged nginx (port 8080, non-root)
############################
FROM nginxinc/nginx-unprivileged:stable-alpine AS runtime
COPY frontend/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /repo/frontend/dist /usr/share/nginx/html
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8080/healthz || exit 1
