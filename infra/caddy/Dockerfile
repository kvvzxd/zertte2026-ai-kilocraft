# syntax=docker/dockerfile:1
# Build context: repository root. Builds the PWA and serves it with Caddy.

FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
RUN npm ci -w apps/web --include-workspace-root=false --no-audit --no-fund
COPY apps/web apps/web
RUN npm run build -w apps/web

FROM caddy:2.11-alpine
COPY infra/caddy/Caddyfile /etc/caddy/Caddyfile
COPY --from=build /app/apps/web/dist /srv
