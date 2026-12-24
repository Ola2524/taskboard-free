# ---- Backend: install deps ----
FROM node:20-alpine AS deps-backend
WORKDIR /app
COPY backend/package.json backend/package-lock.json ./
RUN npm ci

# ---- Backend: generate prisma client + compile ----
FROM node:20-alpine AS build-backend
WORKDIR /app
COPY --from=deps-backend /app/node_modules ./node_modules
COPY backend/ .
ENV DATABASE_URL=postgresql://placeholder:placeholder@localhost:5432/placeholder
RUN npm run prisma:generate && npm run build

# ---- Backend: runtime image ----
FROM node:20-alpine AS backend
WORKDIR /app
RUN addgroup -S app && adduser -S app -G app
COPY --from=deps-backend /app/node_modules ./node_modules
COPY --from=build-backend /app/dist ./dist
COPY --from=build-backend /app/prisma ./prisma
COPY backend/package.json .
USER app
EXPOSE 4000
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD wget -qO- http://localhost:4000/health || exit 1
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/server.js"]

# ---- Frontend: install deps + build static assets ----
FROM node:20-alpine AS build-frontend
WORKDIR /app
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ .
ARG VITE_API_URL=http://localhost:4000
ENV VITE_API_URL=$VITE_API_URL
RUN npm run build

# ---- Frontend: serve with nginx ----
FROM nginx:alpine AS frontend
COPY --from=build-frontend /app/dist /usr/share/nginx/html
EXPOSE 80
