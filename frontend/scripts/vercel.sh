#!/bin/sh
# Vercel install / build for the frontend. Works whether the Vercel project's Root Directory is the
# repo root or frontend/ (both vercel.json files call this script).
#   sh scripts/vercel.sh install | build | ignore
set -eu
cd "$(dirname "$0")/.."
PNPM="npx --yes pnpm@12.23.0"

case "${1:-}" in
  install)
    $PNPM install --frozen-lockfile
    ;;
  build)
    # Demo defaults until the real API is live. Values set in Vercel's Environment Variables win.
    # Every VITE_ value is PUBLIC (it ends up in the browser bundle): never put a secret here.
    : "${VITE_APP_NAME:=WorkHub}"
    : "${VITE_APP_ENV:=staging}"
    : "${VITE_APP_VERSION:=${VERCEL_GIT_COMMIT_SHA:-0.1.0}}"
    : "${VITE_API_BASE_URL:=/api/v1}"
    : "${VITE_SOCKET_URL:=/}"
    : "${VITE_API_TIMEOUT_MS:=15000}"
    : "${VITE_USE_MOCKS:=true}"
    : "${VITE_TENANT_MODE:=path}"
    : "${VITE_ROOT_DOMAIN:=${VERCEL_PROJECT_PRODUCTION_URL:-workhub.vercel.app}}"
    : "${VITE_DEFAULT_LOCALE:=en}"
    : "${VITE_ENABLE_DEVTOOLS:=false}"
    : "${VITE_SENTRY_DSN:=}"
    export VITE_APP_NAME VITE_APP_ENV VITE_APP_VERSION VITE_API_BASE_URL VITE_SOCKET_URL \
      VITE_API_TIMEOUT_MS VITE_USE_MOCKS VITE_TENANT_MODE VITE_ROOT_DOMAIN VITE_DEFAULT_LOCALE \
      VITE_ENABLE_DEVTOOLS VITE_SENTRY_DSN
    $PNPM run build
    ;;
  ignore)
    # Vercel skips the build on exit 0. Build unless frontend/ is unchanged since the last
    # successful deployment of this branch (no previous deployment, or an unknown commit: build).
    prev="${VERCEL_GIT_PREVIOUS_SHA:-}"
    [ -n "$prev" ] || exit 1
    git cat-file -e "$prev^{commit}" 2>/dev/null || exit 1
    git diff --quiet "$prev" HEAD -- . && exit 0
    exit 1
    ;;
  *)
    echo "usage: sh scripts/vercel.sh install|build|ignore" >&2
    exit 2
    ;;
esac
