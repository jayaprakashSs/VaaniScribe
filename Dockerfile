# Stage 1: Build client & server
FROM node:22-alpine AS builder
WORKDIR /app

COPY package.json tsconfig.base.json ./
COPY server/package.json ./server/
COPY client/package.json ./client/

RUN npm --prefix server ci && npm --prefix client ci

COPY server ./server
COPY client ./client

RUN npm --prefix server run db:generate \
  && npm --prefix client run build \
  && npm --prefix server run build

# Stage 2: Production runtime
FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production

RUN addgroup -g 1001 -S nodejs && adduser -S appuser -u 1001

COPY --from=builder /app/server/package.json ./server/package.json
COPY --from=builder /app/server/node_modules ./server/node_modules
COPY --from=builder /app/server/dist ./server/dist
COPY --from=builder /app/server/prisma ./server/prisma
COPY --from=builder /app/client/dist ./client/dist

USER appuser
EXPOSE 4000

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD wget -qO- http://localhost:4000/api/v1/health/live || exit 1

CMD ["sh", "-c", "npx --prefix server prisma migrate deploy && node server/dist/server.js"]
