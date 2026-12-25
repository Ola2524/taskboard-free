# ---- Stage 1: build the backend (Express + Prisma) ----
FROM node:20-alpine AS backend-build
WORKDIR /app/backend
COPY backend/package.json backend/package-lock.json ./
RUN npm ci
COPY backend/ ./
RUN npx prisma generate && npm run build

# ---- Stage 2: build the frontend (Vite + React) ----
FROM node:20-alpine AS frontend-build
WORKDIR /app/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
# VITE_API_URL is baked in at build time. Use a relative path so the SPA
# calls the API on the same origin (the backend serves the static files).
ARG VITE_API_URL=/api
ENV VITE_API_URL=$VITE_API_URL
COPY frontend/ ./
RUN npm run build

# ---- Stage 3: runtime ----
FROM node:20-alpine
RUN addgroup -S app && adduser -S app -G app
WORKDIR /app
# Backend runtime files
COPY --from=backend-build --chown=app:app /app/backend/dist ./dist
COPY --from=backend-build --chown=app:app /app/backend/node_modules ./node_modules
COPY --from=backend-build --chown=app:app /app/backend/prisma ./prisma
# Frontend static build
COPY --from=frontend-build --chown=app:app /app/frontend/dist ./public
USER app
ENV PORT=4000
EXPOSE 4000
# Apply pending Prisma migrations, then start the API.
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/server.js"]
