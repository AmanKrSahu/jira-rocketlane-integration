# ── Stage 1: Builder ────────────────────────────────────────────────────────
FROM node:20-alpine AS builder

WORKDIR /app

COPY package*.json ./
COPY tsconfig.json ./
COPY prisma ./prisma/
COPY prisma.config.ts ./

# Install ALL dependencies (including devDeps needed for TypeScript compilation)
RUN npm ci

# Generate Prisma client so TypeScript can resolve @prisma/client types during tsc
RUN npx prisma generate

# Compile TypeScript → dist/
COPY src ./src
RUN npm run build


# ── Stage 2: Production ──────────────────────────────────────────────────────
FROM node:20-alpine AS production

RUN addgroup -S appgroup && adduser -S appuser -G appgroup

WORKDIR /app

COPY package*.json ./

# Install production dependencies only
RUN npm ci --omit=dev

COPY prisma ./prisma/
COPY prisma.config.ts ./

# Generate Prisma client against the production node_modules (consistent, no cross-stage copy)
# DATABASE_URL is not needed here — generate only reads the schema file
RUN npx prisma generate

# Copy compiled app from builder
COPY --from=builder /app/dist ./dist

# Copy entrypoint (runs migrations then starts the server)
COPY docker-entrypoint.sh ./docker-entrypoint.sh
RUN chmod +x docker-entrypoint.sh

# Create logs directory before dropping privileges
RUN mkdir -p logs && chown -R appuser:appgroup /app

USER appuser

EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO- http://localhost:8000/health || exit 1

ENTRYPOINT ["./docker-entrypoint.sh"]
