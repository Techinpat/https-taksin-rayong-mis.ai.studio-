# =============================================================================
# วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง สังกัด องค์การบริหารส่วนจังหวัดระยอง
# Production Dockerfile — Multi-Stage Build & Hardened Non-Root Container
# =============================================================================

# -----------------------------------------------------------------------------
# Stage 1: Build Frontend Assets & Dependencies
# -----------------------------------------------------------------------------
FROM node:22-alpine AS builder

WORKDIR /app

# Copy dependency manifests
COPY package.json ./

# Install all dependencies (including devDependencies required for build)
RUN npm install

# Copy application source code
COPY tsconfig.json vite.config.ts index.html ./
COPY public ./public
COPY src ./src
COPY server.ts ./

# Build production frontend bundle into /app/dist
RUN npm run build

# -----------------------------------------------------------------------------
# Stage 2: Production Runtime
# -----------------------------------------------------------------------------
FROM node:22-alpine AS runner

WORKDIR /app

# Install curl for healthcheck probes and timezone data
RUN apk add --no-cache curl tzdata

# Environment configuration
ENV NODE_ENV=production \
    PORT=3000 \
    TZ=Asia/Bangkok

# Copy dependencies and build artifacts from builder
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/src ./src
COPY --from=builder /app/server.ts ./server.ts
COPY --from=builder /app/tsconfig.json ./tsconfig.json
COPY --from=builder /app/public ./public

# Prepare directories for local storage, backups, and runtime logs with proper permissions
RUN mkdir -p /app/storage/avatars \
             /app/storage/backups \
             /app/storage/documents \
             /app/storage/signatures \
             /app/backups \
             /app/logs && \
    chown -R node:node /app

# Run container as non-root user for security compliance
USER node

# Expose internal application port
EXPOSE 3000

# Container healthcheck
HEALTHCHECK --interval=30s --timeout=10s --start-period=20s --retries=3 \
  CMD curl -f http://localhost:3000/api/health || exit 1

# Start the MIS production server
CMD ["npm", "start"]
