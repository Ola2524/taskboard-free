# Multi-stage build for the backend. Build context = repository root,
# so all paths are prefixed with backend/.

# ---- Stage 1: build ----
FROM node:20-alpine AS build
WORKDIR /app
COPY backend/package.json backend/package-lock.json ./
RUN npm ci
COPY backend/prisma ./prisma
RUN npx prisma generate
COPY backend/tsconfig.json ./tsconfig.json
COPY backend/src ./src
RUN npm run build

# ---- Stage 2: runtime ----
FROM node:20-alpine
RUN addgroup -S app && adduser -S app -G app
WORKDIR /app
COPY backend/package.json backend/package-lock.json ./
# Full install (not --omit=dev) so the prisma CLI stays available
# for npx prisma migrate deploy at container start.
RUN npm ci
COPY backend/prisma ./prisma
RUN npx prisma generate
COPY --from=build /app/dist ./dist
USER app
ENV NODE_ENV=production PORT=4000
EXPOSE 4000
HEALTHCHECK --interval=10s --timeout=3s --start-period=20s --retries=5 CMD wget -qO- http://127.0.0.1:4000/health || exit 1
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/server.js"]
