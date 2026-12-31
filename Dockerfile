# Multi-stage production Dockerfile for Western Canada Hunan Association (hunanweb)
# Uses Node 24's built-in node:sqlite (zero native C++ build dependencies)

FROM node:24-alpine AS builder
WORKDIR /app

# Install server dependencies & build TypeScript
COPY server/package.json server/package-lock.json ./server/
RUN npm --prefix server ci --no-audit --no-fund
COPY server/tsconfig.json ./server/
COPY server/src ./server/src
RUN npm --prefix server run build
RUN npm --prefix server prune --omit=dev

# Install client dependencies & build Vite production bundle
COPY client/package.json client/package-lock.json ./client/
RUN npm --prefix client ci --no-audit --no-fund
COPY client/index.html client/tsconfig.json client/vite.config.ts ./client/
COPY client/src ./client/src
COPY public ./public
RUN npm --prefix client run build

# --- Runtime Image ---
FROM node:24-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=6010 \
    DB_PATH=/app/data/hunanweb.db

COPY --from=builder /app/server/package.json ./server/package.json
COPY --from=builder /app/server/node_modules ./server/node_modules
COPY --from=builder /app/server/dist ./server/dist
COPY --from=builder /app/client/dist ./client/dist
COPY VERSION ./VERSION

# Ensure mount points exist and declare volumes for SQLite database, mapped media, and optional public overrides
RUN mkdir -p /app/data /app/media/images /app/media/video /app/media/docs/drive /app/public
VOLUME ["/app/data", "/app/media", "/app/public"]

EXPOSE 6010

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD wget -qO- http://127.0.0.1:6010/api/public/site >/dev/null 2>&1 || exit 1

CMD ["node", "server/dist/index.js"]
