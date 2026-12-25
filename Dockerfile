# syntax=docker/dockerfile:1

# ---------- backend build ----------
FROM node:20-alpine AS backend-build
WORKDIR /app
COPY backend/package.json backend/package-lock.json ./backend/
RUN cd backend && npm ci
COPY backend/ ./backend/
RUN cd backend && npx prisma generate && npm run build

# ---------- frontend build ----------
FROM node:20-alpine AS frontend-build
WORKDIR /app
COPY frontend/package.json frontend/package-lock.json ./frontend/
RUN cd frontend && npm ci
COPY frontend/ ./frontend/
ARG VITE_API_URL=http://localhost:4000
ENV VITE_API_URL=$VITE_API_URL
RUN cd frontend && npm run build

# ---------- backend runtime ----------
FROM node:20-alpine AS backend
RUN addgroup -S app && adduser -S app -G app
WORKDIR /app
COPY --from=backend-build --chown=app:app /app/backend/dist ./dist
COPY --from=backend-build --chown=app:app /app/backend/node_modules ./node_modules
COPY --from=backend-build --chown=app:app /app/backend/prisma ./prisma
USER app
ENV NODE_ENV=production PORT=4000
EXPOSE 4000
HEALTHCHECK --interval=10s --timeout=3s --start-period=15s --retries=5 CMD wget -qO- http://127.0.0.1:4000/health || exit 1
CMD ["node", "dist/server.js"]

# ---------- frontend runtime ----------
FROM nginx:1.27-alpine AS frontend
COPY --from=frontend-build /app/frontend/dist /usr/share/nginx/html
EXPOSE 80
