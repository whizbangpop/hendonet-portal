# syntax=docker/dockerfile:1
#
# Multi-stage build for the HendoNET Services Portal. Every stage pins the SAME Node base
# image — this project uses better-sqlite3 (a native addon) and the Prisma
# CLI, both of which are sensitive to Node version mismatches between where
# a native module is compiled and where it's run. Keeping the build and
# runtime stages on an identical Node build sidesteps that entirely.
#
# Node 24 is used (not just any LTS) because the Prisma CLI (`generate`,
# `migrate deploy`) needs Node's native `require(esm)` support, which
# requires Node ^20.19 || ^22.12 || >=24.0.

ARG NODE_VERSION=24-slim

# ---- deps: install full dependencies (build tools for native modules) ----
FROM node:${NODE_VERSION} AS deps
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ \
    && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json ./
RUN npm ci

# ---- builder: generate the Prisma client and build the Next.js app ----
FROM node:${NODE_VERSION} AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN rm -rf generated dev.db
RUN npx prisma generate
RUN npm run build

# ---- prod-deps: production-only dependencies for the runtime image ----
FROM node:${NODE_VERSION} AS prod-deps
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ \
    && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

# ---- runner: final runtime image ----
FROM node:${NODE_VERSION} AS runner
WORKDIR /app
ENV NODE_ENV=production

COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/generated ./generated
COPY --from=builder /app/public ./public
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/prisma.config.ts ./prisma.config.ts
COPY --from=builder /app/next.config.ts ./next.config.ts
COPY --from=builder /app/package.json ./package.json
COPY docker/entrypoint.sh ./docker/entrypoint.sh
RUN chmod +x ./docker/entrypoint.sh

# The SQLite database and ticket attachments live here. Mount a volume so
# they survive restarts and upgrades. See docker-compose.yml.
RUN mkdir -p /app/data/attachments
ENV DATA_DIR=/app/data

EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/signin').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
ENTRYPOINT ["./docker/entrypoint.sh"]
